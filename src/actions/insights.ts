"use server";

import { z } from "zod";
import { assertAdmin, logAuditEvent } from "@/lib/admin-auth.server";
import {
  DEFAULT_FINANCE_SETTINGS,
  EXPENSE_CATEGORIES,
  computeInsightsReport,
  resolveDateRange,
  todayInColombo,
  type CustomerOrderRef,
  type DatePreset,
  type ExpenseCategory,
  type FinanceSettings,
  type InsightsActionResponse,
  type OperatingExpense,
  type OrderItemCostSnapshot,
  type OrderScope,
  type RawCategory,
  type RawCoupon,
  type RawOrder,
  type RawProduct,
} from "@/lib/insights.utils";
import { getSupabaseAdmin } from "@/lib/supabase/admin.server";

const querySchema = z.object({
  preset: z.enum(["day", "week", "month", "year", "custom"]).default("month"),
  anchorDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  customStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  customEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  scope: z.enum(["all_active", "confirmed_plus", "delivered_only"]).default("all_active"),
});

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(err.message && err.message.includes("does not exist"))
  );
}

async function fetchPaginatedOrders(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  startIso: string,
  endIso: string,
): Promise<RawOrder[]> {
  const all: RawOrder[] = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .gte("created_at", startIso)
      .lte("created_at", endIso)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const batch = (data ?? []) as RawOrder[];
    all.push(...batch);
    if (batch.length < pageSize) break;
  }
  return all;
}

async function fetchAllCustomerOrderRefs(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  endIso: string,
): Promise<CustomerOrderRef[]> {
  const all: CustomerOrderRef[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("orders")
      .select("id, user_id, phone, email, status, created_at")
      .lte("created_at", endIso)
      .order("created_at", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const batch = (data ?? []) as CustomerOrderRef[];
    all.push(...batch);
    if (batch.length < pageSize) break;
  }
  return all;
}

async function fetchRecent60dSlugs(supabase: ReturnType<typeof getSupabaseAdmin>): Promise<Set<string>> {
  const cutoffIso = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
  const slugs = new Set<string>();
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("orders")
      .select("status, order_items(product_slug)")
      .gte("created_at", cutoffIso)
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    for (const o of rows as Array<{ status: string; order_items?: Array<{ product_slug: string }> }>) {
      if (["cancelled", "payment_pending", "payment_processing", "processing_failed"].includes(o.status)) {
        continue;
      }
      for (const it of o.order_items ?? []) {
        if (it.product_slug) slugs.add(it.product_slug);
      }
    }
    if (rows.length < pageSize) break;
  }
  return slugs;
}

export async function getInsightsReportAction(
  accessToken: string | null | undefined,
  rawParams: {
    preset?: DatePreset;
    anchorDate?: string;
    customStart?: string;
    customEnd?: string;
    scope?: OrderScope;
  },
): Promise<InsightsActionResponse> {
  await assertAdmin(accessToken);
  const parsed = querySchema.parse(rawParams ?? {});
  const anchor = parsed.anchorDate ?? todayInColombo();
  const range = resolveDateRange(parsed.preset, anchor, parsed.customStart, parsed.customEnd);
  const supabase = getSupabaseAdmin(accessToken);

  const [
    orders,
    allCustomerOrders,
    recent60dProductSlugs,
    productsRes,
    categoriesRes,
    couponsRes,
    productCostsRes,
    variantCostsRes,
    financeSettingsRes,
    expensesRes,
  ] = await Promise.all([
    fetchPaginatedOrders(supabase, range.prevStartIso, range.endIso),
    fetchAllCustomerOrderRefs(supabase, range.endIso),
    fetchRecent60dSlugs(supabase),
    supabase.from("products").select("*, product_variants(*)").order("created_at", { ascending: false }),
    supabase.from("categories").select("slug, name").order("sort_order", { ascending: true }),
    supabase.from("coupons").select("code, discount_type"),
    supabase.from("product_costs").select("product_id, cost_unstitched, cost_stitched"),
    supabase.from("product_variant_costs").select("variant_id, cost_override"),
    supabase.from("finance_settings").select("*").eq("id", 1).maybeSingle(),
    supabase
      .from("operating_expenses")
      .select("*")
      .gte("expense_date", range.prevStartDate)
      .lte("expense_date", range.endDate)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (productsRes.error) throw new Error(productsRes.error.message);

  let migrationPending =
    isMissingTableError(productCostsRes.error) ||
    isMissingTableError(variantCostsRes.error) ||
    isMissingTableError(financeSettingsRes.error) ||
    isMissingTableError(expensesRes.error);

  const orderIds = orders.map((o) => o.id);
  const itemCostSnapshots: OrderItemCostSnapshot[] = [];
  if (orderIds.length > 0 && !migrationPending) {
    // Query order_item_costs in batches of 200 order IDs
    for (let i = 0; i < orderIds.length; i += 200) {
      const chunk = orderIds.slice(i, i + 200);
      const { data: snapRows, error: snapErr } = await supabase
        .from("order_item_costs")
        .select("order_item_id, unit_cost, cost_source")
        .in("order_id", chunk);
      if (isMissingTableError(snapErr)) {
        migrationPending = true;
        break;
      }
      if (snapErr) throw new Error(snapErr.message);
      itemCostSnapshots.push(...((snapRows ?? []) as OrderItemCostSnapshot[]));
    }
  }

  const productCostMap = new Map<
    string,
    { cost_unstitched: number | null; cost_stitched: number | null }
  >();
  if (!productCostsRes.error) {
    for (const row of productCostsRes.data ?? []) {
      productCostMap.set(String(row.product_id), {
        cost_unstitched: row.cost_unstitched != null ? Number(row.cost_unstitched) : null,
        cost_stitched: row.cost_stitched != null ? Number(row.cost_stitched) : null,
      });
    }
  }

  const variantCostMap = new Map<string, number | null>();
  if (!variantCostsRes.error) {
    for (const row of variantCostsRes.data ?? []) {
      variantCostMap.set(
        String(row.variant_id),
        row.cost_override != null ? Number(row.cost_override) : null,
      );
    }
  }

  const products: RawProduct[] = ((productsRes.data ?? []) as RawProduct[]).map((p) => {
    const pCost = p.id ? productCostMap.get(p.id) : undefined;
    return {
      ...p,
      cost_unstitched: pCost?.cost_unstitched ?? null,
      cost_stitched: pCost?.cost_stitched ?? null,
      product_variants: (p.product_variants ?? []).map((v) => ({
        ...v,
        cost_override: v.id ? (variantCostMap.get(v.id) ?? null) : null,
      })),
    };
  });

  const financeSettings: FinanceSettings =
    !financeSettingsRes.error && financeSettingsRes.data
      ? {
          card_fee_pct: Number(financeSettingsRes.data.card_fee_pct ?? DEFAULT_FINANCE_SETTINGS.card_fee_pct),
          courier_first_piece: Number(
            financeSettingsRes.data.courier_first_piece ?? DEFAULT_FINANCE_SETTINGS.courier_first_piece,
          ),
          courier_extra_piece: Number(
            financeSettingsRes.data.courier_extra_piece ?? DEFAULT_FINANCE_SETTINGS.courier_extra_piece,
          ),
          cod_extra_fee: Number(financeSettingsRes.data.cod_extra_fee ?? DEFAULT_FINANCE_SETTINGS.cod_extra_fee),
          packaging_cost_per_order: Number(
            financeSettingsRes.data.packaging_cost_per_order ?? DEFAULT_FINANCE_SETTINGS.packaging_cost_per_order,
          ),
          default_tailoring_cost: Number(
            financeSettingsRes.data.default_tailoring_cost ?? DEFAULT_FINANCE_SETTINGS.default_tailoring_cost,
          ),
          updated_at: financeSettingsRes.data.updated_at,
        }
      : { ...DEFAULT_FINANCE_SETTINGS };

  const allExpenses: OperatingExpense[] = !expensesRes.error
    ? ((expensesRes.data ?? []) as Array<{
        id: string;
        expense_date: string;
        category: ExpenseCategory;
        description: string | null;
        amount: number | string | null;
        created_at?: string;
        updated_at?: string;
      }>).map((e) => ({
        id: String(e.id),
        expense_date: String(e.expense_date).slice(0, 10),
        category: e.category,
        description: String(e.description ?? ""),
        amount: Number(e.amount ?? 0),
        created_at: e.created_at,
        updated_at: e.updated_at,
      }))
    : [];

  const report = computeInsightsReport({
    range,
    scope: parsed.scope,
    orders,
    itemCostSnapshots,
    products,
    categories: (categoriesRes.data ?? []) as RawCategory[],
    coupons: (couponsRes.data ?? []) as RawCoupon[],
    expenses: allExpenses,
    financeSettings,
    allCustomerOrders,
    recent60dProductSlugs,
  });

  // Return expenses within the active selected window for the CRUD log
  const currentWindowExpenses = allExpenses.filter(
    (e) => e.expense_date >= range.startDate && e.expense_date <= range.endDate,
  );

  return {
    report,
    financeSettings,
    expenses: currentWindowExpenses,
    migrationPending,
  };
}

const financeSettingsSchema = z.object({
  card_fee_pct: z.number().min(0).max(100),
  courier_first_piece: z.number().min(0).max(50000),
  courier_extra_piece: z.number().min(0).max(50000),
  cod_extra_fee: z.number().min(0).max(50000),
  packaging_cost_per_order: z.number().min(0).max(50000),
  default_tailoring_cost: z.number().min(0).max(100000),
});

export async function saveFinanceSettingsAction(
  accessToken: string | null | undefined,
  rawInput: z.input<typeof financeSettingsSchema>,
): Promise<FinanceSettings> {
  const admin = await assertAdmin(accessToken);
  const input = financeSettingsSchema.parse(rawInput);
  const supabase = getSupabaseAdmin(accessToken);
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from("finance_settings")
    .upsert(
      {
        id: 1,
        ...input,
        updated_at: nowIso,
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      throw new Error("Database migration required before saving finance settings.");
    }
    throw new Error(error.message);
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "update_finance_settings",
    entityType: "finance_settings",
    entityId: "1",
    details: input,
    accessToken,
  });

  return {
    card_fee_pct: Number(data.card_fee_pct),
    courier_first_piece: Number(data.courier_first_piece),
    courier_extra_piece: Number(data.courier_extra_piece),
    cod_extra_fee: Number(data.cod_extra_fee),
    packaging_cost_per_order: Number(data.packaging_cost_per_order),
    default_tailoring_cost: Number(data.default_tailoring_cost),
    updated_at: data.updated_at,
  };
}

const expenseCategoryValues = EXPENSE_CATEGORIES.map((c) => c.value) as [
  ExpenseCategory,
  ...ExpenseCategory[],
];

const operatingExpenseSchema = z.object({
  id: z.string().uuid().optional(),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date."),
  category: z.enum(expenseCategoryValues),
  description: z.string().trim().min(2, "Enter a description.").max(200),
  amount: z.number().min(0, "Amount must be 0 or more.").max(100000000),
});

export async function upsertOperatingExpenseAction(
  accessToken: string | null | undefined,
  rawInput: z.input<typeof operatingExpenseSchema>,
): Promise<OperatingExpense> {
  const admin = await assertAdmin(accessToken);
  const input = operatingExpenseSchema.parse(rawInput);
  const supabase = getSupabaseAdmin(accessToken);
  const nowIso = new Date().toISOString();

  const row = {
    expense_date: input.expense_date,
    category: input.category,
    description: input.description,
    amount: input.amount,
    updated_at: nowIso,
    ...(input.id ? { id: input.id } : {}),
  };

  const { data, error } = await supabase
    .from("operating_expenses")
    .upsert(row)
    .select("*")
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      throw new Error("Database migration required before saving expenses.");
    }
    throw new Error(error.message);
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "upsert_operating_expense",
    entityType: "operating_expense",
    entityId: data.id,
    details: {
      expense_date: data.expense_date,
      category: data.category,
      description: data.description,
      amount: Number(data.amount),
    },
    accessToken,
  });

  return {
    id: String(data.id),
    expense_date: String(data.expense_date).slice(0, 10),
    category: data.category as ExpenseCategory,
    description: String(data.description),
    amount: Number(data.amount),
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

export async function deleteOperatingExpenseAction(
  accessToken: string | null | undefined,
  expenseId: string,
): Promise<{ success: true }> {
  const admin = await assertAdmin(accessToken);
  const supabase = getSupabaseAdmin(accessToken);

  const { data, error } = await supabase
    .from("operating_expenses")
    .delete()
    .eq("id", expenseId)
    .select("id, description, amount")
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      throw new Error("Database migration required before deleting expenses.");
    }
    throw new Error(error.message);
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "delete_operating_expense",
    entityType: "operating_expense",
    entityId: expenseId,
    details: { description: data?.description, amount: Number(data?.amount ?? 0) },
    accessToken,
  });

  return { success: true };
}
