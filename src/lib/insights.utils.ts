import { FREE_DELIVERY_FROM, SIZES, DENIM_SIZES, FREE_SIZES } from "./catalog";
import { COD_MIN_DEPOSIT, getCodBalanceDue, requiresCodDeposit } from "./cod-deposit";

export type DatePreset = "day" | "week" | "month" | "year" | "custom";
export type CustomShortcut = "last_7" | "last_14" | "last_30" | "this_month" | "last_month";
export type OrderScope = "all_active" | "confirmed_plus" | "delivered_only";

export type ExpenseCategory =
  | "marketing"
  | "packaging"
  | "shipping_adjustments"
  | "rent_utilities"
  | "staff"
  | "software"
  | "tailoring_overhead"
  | "other";

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "marketing", label: "Marketing & Ads" },
  { value: "packaging", label: "Packaging" },
  { value: "shipping_adjustments", label: "Shipping Adjustments" },
  { value: "tailoring_overhead", label: "Tailoring & Alterations" },
  { value: "rent_utilities", label: "Rent & Utilities" },
  { value: "staff", label: "Staff" },
  { value: "software", label: "Software" },
  { value: "other", label: "Other" },
];

export type FinanceSettings = {
  card_fee_pct: number;
  courier_first_piece: number;
  courier_extra_piece: number;
  cod_extra_fee: number;
  packaging_cost_per_order: number;
  default_tailoring_cost: number;
  updated_at?: string;
};

export const DEFAULT_FINANCE_SETTINGS: FinanceSettings = {
  card_fee_pct: 3.5,
  courier_first_piece: 450,
  courier_extra_piece: 100,
  cod_extra_fee: 50,
  packaging_cost_per_order: 75,
  default_tailoring_cost: 2200,
};

export type OperatingExpense = {
  id: string;
  expense_date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  description: string;
  amount: number;
  created_at?: string;
  updated_at?: string;
};

export type InsightsQueryParams = {
  preset: DatePreset;
  anchorDate: string; // YYYY-MM-DD in Asia/Colombo
  customStart?: string;
  customEnd?: string;
  scope: OrderScope;
};

export type ResolvedDateRange = {
  preset: DatePreset;
  startDate: string;
  endDate: string;
  startIso: string;
  endIso: string;
  prevStartDate: string;
  prevEndDate: string;
  prevStartIso: string;
  prevEndIso: string;
  granularity: "hour" | "day" | "month";
  label: string;
  prevLabel: string;
};

export type UncostedSoldItem = {
  productId: string | null;
  slug: string;
  name: string;
  stitching: string;
  size: string | null;
  units: number;
  revenue: number;
};

export type TimelineBucket = {
  key: string;
  label: string;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
  operatingExpenses: number;
  estNetProfit: number;
  advanceDeposits: number;
  cardCollected: number;
  bankCollected: number;
  codBalanceDue: number;
  discounts: number;
  refunds: number;
  deliveryBilled: number;
  orders: number;
  aov: number;
};

export type StatusFunnelRow = {
  status: string;
  label: string;
  count: number;
  value: number;
  sharePct: number;
};

export type ProductProfitabilityRow = {
  productId: string | null;
  slug: string;
  name: string;
  colour: string;
  fabric: string;
  categories: string[];
  subcategory: string | null;
  units: number;
  revenue: number;
  cogs: number;
  grossProfit: number | null;
  marginPct: number | null;
  costCoveragePct: number;
  stock: number;
  isActive: boolean;
};

export type GroupPerformanceRow = {
  key: string;
  label: string;
  units: number;
  revenue: number;
  sharePct: number;
  cogs: number;
  grossProfit: number | null;
  marginPct: number | null;
};

export type DeadStockRow = {
  productId: string | null;
  slug: string;
  name: string;
  colour: string;
  fabric: string;
  stock: number;
  retailValue: number;
  costValue: number | null;
  capitalTiedUp: number;
  hasCost: boolean;
};

export type LowStockRow = {
  productId: string | null;
  slug: string;
  name: string;
  colour: string;
  stitching: "unstitched" | "stitched";
  size: string;
  stock: number;
  unitCost: number | null;
  restockTarget: number;
  restockUnitsNeeded: number;
  estRestockCost: number | null;
};

export type BrokenSizeProduct = {
  productId: string | null;
  slug: string;
  name: string;
  colour: string;
  totalStock: number;
  missingCoreSizes: string[];
  inStockSizes: string[];
};

export type SizeDemandRow = {
  size: string;
  unitsSold: number;
  sharePct: number;
  revenue: number;
  stockOnHand: number;
};

export type StitchingComparisonRow = {
  stitching: "unstitched" | "stitched";
  label: string;
  units: number;
  revenue: number;
  sharePct: number;
  avgUnitPrice: number;
  cogs: number;
  grossProfit: number | null;
  marginPct: number | null;
  costCoveragePct: number;
};

export type CustomerSummaryRow = {
  key: string;
  name: string;
  phone: string;
  email: string | null;
  district: string;
  city: string;
  orders: number;
  netSpend: number;
  estGrossProfit: number | null;
  isReturning: boolean;
};

export type DistrictRow = {
  district: string;
  topCity: string;
  orders: number;
  revenue: number;
  sharePct: number;
  grossProfit: number | null;
  codOrders: number;
  codPct: number;
};

export type CouponRoiRow = {
  code: string;
  discountType: string;
  uses: number;
  revenue: number;
  discountGiven: number;
  grossProfit: number | null;
  postDiscountMarginPct: number | null;
};

export type AdvanceLedgerRow = {
  orderId: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  phone: string;
  district: string;
  paymentMethod: string;
  status: string;
  total: number;
  advanceDeposit: number;
  balanceDue: number;
  slipReference: string | null;
  needsDeposit: boolean;
};

export type PaymentChannelRow = {
  method: "card" | "bank" | "cod";
  label: string;
  orders: number;
  sharePct: number;
  netTotal: number;
  collectedUpfront: number;
  courierDue: number;
  estGatewayFee: number;
};

export type InsightsReport = {
  range: ResolvedDateRange;
  scope: OrderScope;
  kpis: {
    netRevenue: number;
    netRevenueDeltaPct: number | null;
    grossProductSales: number;
    grossProfit: number;
    grossProfitDeltaPct: number | null;
    grossMarginPct: number | null;
    costCoveragePct: number;
    costedProductRevenue: number;
    uncostedProductRevenue: number;
    estNetProfit: number;
    estNetProfitDeltaPct: number | null;
    netMarginPct: number | null;
    cogs: number;
    cogsDeltaPct: number | null;
    combinedVariableCosts: number;
    aov: number;
    aovDeltaPct: number | null;
    totalDiscounts: number;
    orderCount: number;
    orderCountDeltaPct: number | null;
    pendingCount: number;
    cancelledCount: number;
    refundAmount: number;
  };
  uncostedItems: UncostedSoldItem[];
  timeline: TimelineBucket[];
  pnl: {
    grossProductSales: number;
    promoDiscounts: number;
    refunds: number;
    productRefunds: number;
    deliveryRefunds: number;
    netProductSales: number;
    costedProductSales: number;
    uncostedProductSales: number;
    deliveryBilled: number;
    netRevenue: number;
    cogs: number;
    grossProfit: number;
    estCourierCost: number;
    deliveryNet: number;
    gatewayFees: number;
    packagingCost: number;
    operatingExpenses: number;
    estNetProfit: number;
    freeDeliveryThresholdOrders: number;
    freeDeliveryThresholdWaived: number;
    freeDeliveryCouponOrders: number;
    freeDeliveryCouponWaived: number;
  };
  statusFunnel: {
    rows: StatusFunnelRow[];
    totalPlaced: number;
    cancellationRatePct: number;
    refundRatePct: number;
  };
  checkoutHolds: {
    cardInitiated: number;
    cardPaid: number;
    cardAbandonedHolds: number;
    cardConversionPct: number | null;
    bankInitiated: number;
    bankProofSubmitted: number;
    bankProofConversionPct: number | null;
    avgBankVerificationMinutes: number | null;
    processingFailedCount: number;
  };
  inventory: {
    stockValueAtCost: number;
    stockValueAtRetail: number;
    potentialGrossProfit: number;
    projectedMarginPct: number | null;
    totalUnitsOnHand: number;
    costedSkuCount: number;
    totalSkuCount: number;
    skuCostCoveragePct: number;
  };
  stitchingMix: StitchingComparisonRow[];
  sizeDemand: SizeDemandRow[];
  brokenSizeProducts: BrokenSizeProduct[];
  deadStock: DeadStockRow[];
  topProducts: ProductProfitabilityRow[];
  groupPerformance: {
    categories: GroupPerformanceRow[];
    fabrics: GroupPerformanceRow[];
    subcategories: GroupPerformanceRow[];
    colourGroups: GroupPerformanceRow[];
  };
  markdownPerformance: {
    fullPriceUnits: number;
    fullPriceRevenue: number;
    fullPriceMarginPct: number | null;
    markdownUnits: number;
    markdownRevenue: number;
    markdownMarginPct: number | null;
  };
  lowStock: LowStockRow[];
  customers: {
    activeBuyers: number;
    newCustomers: number;
    returningCustomers: number;
    repeatBuyerRatePct: number;
    returningRevenueSharePct: number;
    topCustomers: CustomerSummaryRow[];
  };
  geography: {
    districts: DistrictRow[];
    topCities: Array<{ city: string; district: string; orders: number; revenue: number }>;
  };
  coupons: {
    promoCodeDiscounts: number;
    freeDeliveryWaived: number;
    saleMarkdownSavings: number;
    discountPctOfGrossSales: number;
    rows: CouponRoiRow[];
  };
  codCompliance: {
    aboveThresholdCount: number;
    aboveThresholdConfirmedPlus: number;
    aboveThresholdCancelled: number;
    aboveThresholdCancelRatePct: number;
    aboveThresholdDepositsCollected: number;
    belowOrEqualCount: number;
    belowOrEqualConfirmedPlus: number;
    belowOrEqualCancelled: number;
    belowOrEqualCancelRatePct: number;
  };
  cashFlow: {
    cardCollected: number;
    bankVerifiedCollected: number;
    bankPendingVerification: number;
    codAdvanceDeposits: number;
    codCourierDue: number;
    totalRealizableCash: number;
    upfrontRealizedCashPct: number;
    advanceLedger: AdvanceLedgerRow[];
    paymentMix: PaymentChannelRow[];
  };
  expensesByCategory: Array<{ category: ExpenseCategory; label: string; amount: number }>;
};

export type InsightsActionResponse = {
  report: InsightsReport;
  financeSettings: FinanceSettings;
  expenses: OperatingExpense[];
  migrationPending: boolean;
};

// ============================================================================
// DATE HELPERS (SRI LANKA TIMEZONE: UTC+05:30, NO DST)
// ============================================================================

const SL_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function todayInColombo(): string {
  const nowSl = new Date(Date.now() + SL_OFFSET_MS);
  return formatYmdUtc(nowSl);
}

function formatYmdUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseYmd(ymd: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) {
    const fallback = todayInColombo();
    return parseYmd(fallback);
  }
  return {
    y: Number(match[1]),
    m: Number(match[2]),
    d: Number(match[3]),
  };
}

function addDaysYmd(ymd: string, deltaDays: number): string {
  const { y, m, d } = parseYmd(ymd);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatYmdUtc(dt);
}

function daysBetweenInclusive(startYmd: string, endYmd: string): number {
  const a = parseYmd(startYmd);
  const b = parseYmd(endYmd);
  const t1 = Date.UTC(a.y, a.m - 1, a.d);
  const t2 = Date.UTC(b.y, b.m - 1, b.d);
  return Math.max(1, Math.round((t2 - t1) / DAY_MS) + 1);
}

function startOfSlDayIso(ymd: string): string {
  const { y, m, d } = parseYmd(ymd);
  const utcMs = Date.UTC(y, m - 1, d, 0, 0, 0, 0) - SL_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

function endOfSlDayIso(ymd: string): string {
  const { y, m, d } = parseYmd(ymd);
  const utcMs = Date.UTC(y, m - 1, d, 23, 59, 59, 999) - SL_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

function toSlDateParts(iso: string): { ymd: string; ym: string; hour: number } {
  const ms = new Date(iso).getTime() + SL_OFFSET_MS;
  const d = new Date(ms);
  const ymd = formatYmdUtc(d);
  return {
    ymd,
    ym: ymd.slice(0, 7),
    hour: d.getUTCHours(),
  };
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatHumanDate(ymd: string): string {
  const { y, m, d } = parseYmd(ymd);
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
}

function formatMonthLabel(y: number, m: number): string {
  return `${SHORT_MONTHS[m - 1]} ${y}`;
}

export function resolveDateRange(
  preset: DatePreset,
  anchorDateStr: string,
  customStart?: string,
  customEnd?: string,
): ResolvedDateRange {
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(anchorDateStr) ? anchorDateStr : todayInColombo();
  const { y, m, d } = parseYmd(anchor);

  let startDate = anchor;
  let endDate = anchor;
  let prevStartDate = anchor;
  let prevEndDate = anchor;
  let granularity: "hour" | "day" | "month" = "day";
  let label = "";
  let prevLabel = "";

  if (preset === "day") {
    startDate = anchor;
    endDate = anchor;
    prevStartDate = addDaysYmd(anchor, -1);
    prevEndDate = prevStartDate;
    granularity = "hour";
    label = formatHumanDate(anchor);
    prevLabel = formatHumanDate(prevStartDate);
  } else if (preset === "week") {
    // Monday-to-Sunday week containing anchor
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dow = dt.getUTCDay(); // 0=Sun..6=Sat
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    startDate = addDaysYmd(anchor, mondayOffset);
    endDate = addDaysYmd(startDate, 6);
    prevStartDate = addDaysYmd(startDate, -7);
    prevEndDate = addDaysYmd(endDate, -7);
    granularity = "day";
    label = `${formatHumanDate(startDate)} – ${formatHumanDate(endDate)}`;
    prevLabel = `${formatHumanDate(prevStartDate)} – ${formatHumanDate(prevEndDate)}`;
  } else if (preset === "month") {
    const first = new Date(Date.UTC(y, m - 1, 1));
    const last = new Date(Date.UTC(y, m, 0));
    startDate = formatYmdUtc(first);
    endDate = formatYmdUtc(last);
    const prevFirst = new Date(Date.UTC(y, m - 2, 1));
    const prevLast = new Date(Date.UTC(y, m - 1, 0));
    prevStartDate = formatYmdUtc(prevFirst);
    prevEndDate = formatYmdUtc(prevLast);
    granularity = "day";
    label = formatMonthLabel(y, m);
    prevLabel = formatMonthLabel(prevFirst.getUTCFullYear(), prevFirst.getUTCMonth() + 1);
  } else if (preset === "year") {
    startDate = `${y}-01-01`;
    endDate = `${y}-12-31`;
    prevStartDate = `${y - 1}-01-01`;
    prevEndDate = `${y - 1}-12-31`;
    granularity = "month";
    label = `${y}`;
    prevLabel = `${y - 1}`;
  } else {
    const s = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart) ? customStart : addDaysYmd(anchor, -29);
    const e = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : anchor;
    if (s <= e) {
      startDate = s;
      endDate = e;
    } else {
      startDate = e;
      endDate = s;
    }
    const span = daysBetweenInclusive(startDate, endDate);
    prevEndDate = addDaysYmd(startDate, -1);
    prevStartDate = addDaysYmd(prevEndDate, -(span - 1));
    granularity = span <= 1 ? "hour" : span > 62 ? "month" : "day";
    label = startDate === endDate ? formatHumanDate(startDate) : `${formatHumanDate(startDate)} – ${formatHumanDate(endDate)}`;
    prevLabel = prevStartDate === prevEndDate ? formatHumanDate(prevStartDate) : `${formatHumanDate(prevStartDate)} – ${formatHumanDate(prevEndDate)}`;
  }

  return {
    preset,
    startDate,
    endDate,
    startIso: startOfSlDayIso(startDate),
    endIso: endOfSlDayIso(endDate),
    prevStartDate,
    prevEndDate,
    prevStartIso: startOfSlDayIso(prevStartDate),
    prevEndIso: endOfSlDayIso(prevEndDate),
    granularity,
    label,
    prevLabel,
  };
}

export function stepDateRange(
  preset: DatePreset,
  anchorDateStr: string,
  direction: -1 | 1,
  customStart?: string,
  customEnd?: string,
): { anchorDate: string; customStart?: string; customEnd?: string } {
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(anchorDateStr) ? anchorDateStr : todayInColombo();
  const { y, m, d } = parseYmd(anchor);

  if (preset === "day") {
    return { anchorDate: addDaysYmd(anchor, direction) };
  }
  if (preset === "week") {
    return { anchorDate: addDaysYmd(anchor, direction * 7) };
  }
  if (preset === "month") {
    const nextMonth = new Date(Date.UTC(y, m - 1 + direction, 1));
    const maxDay = new Date(Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 0)).getUTCDate();
    const clamped = new Date(Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth(), Math.min(d, maxDay)));
    return { anchorDate: formatYmdUtc(clamped) };
  }
  if (preset === "year") {
    return { anchorDate: `${y + direction}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` };
  }
  const range = resolveDateRange("custom", anchor, customStart, customEnd);
  const span = daysBetweenInclusive(range.startDate, range.endDate);
  return {
    anchorDate: addDaysYmd(range.endDate, direction * span),
    customStart: addDaysYmd(range.startDate, direction * span),
    customEnd: addDaysYmd(range.endDate, direction * span),
  };
}

export function applyCustomShortcut(shortcut: CustomShortcut): { customStart: string; customEnd: string } {
  const today = todayInColombo();
  const { y, m } = parseYmd(today);

  switch (shortcut) {
    case "last_7":
      return { customStart: addDaysYmd(today, -6), customEnd: today };
    case "last_14":
      return { customStart: addDaysYmd(today, -13), customEnd: today };
    case "last_30":
      return { customStart: addDaysYmd(today, -29), customEnd: today };
    case "this_month":
      return { customStart: `${y}-${String(m).padStart(2, "0")}-01`, customEnd: today };
    case "last_month": {
      const prevFirst = new Date(Date.UTC(y, m - 2, 1));
      const prevLast = new Date(Date.UTC(y, m - 1, 0));
      return { customStart: formatYmdUtc(prevFirst), customEnd: formatYmdUtc(prevLast) };
    }
  }
}

// ============================================================================
// STATUS & COST RESOLUTION HELPERS
// ============================================================================

export const INACTIVE_HOLD_STATUSES = new Set([
  "cancelled",
  "payment_pending",
  "payment_processing",
  "processing_failed",
]);

export const CONFIRMED_PLUS_STATUSES = new Set([
  "paid",
  "confirmed",
  "shipped",
  "delivered",
  "partially_refunded",
  "refunded",
]);

export function orderInScope(status: string, scope: OrderScope): boolean {
  if (scope === "all_active") return !INACTIVE_HOLD_STATUSES.has(status);
  if (scope === "confirmed_plus") return CONFIRMED_PLUS_STATUSES.has(status);
  return status === "delivered";
}

export function normalizeCustomerPhone(raw?: string | null): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("94") && digits.length >= 11) return `0${digits.slice(2)}`;
  if (digits.length === 9 && digits.startsWith("7")) return `0${digits}`;
  return digits;
}

export function customerIdentityKey(order: {
  user_id?: string | null;
  phone?: string | null;
  email?: string | null;
}): string {
  if (order.user_id) return `u:${order.user_id}`;
  const phone = normalizeCustomerPhone(order.phone);
  if (phone) return `p:${phone}`;
  const email = order.email?.trim().toLowerCase();
  if (email) return `e:${email}`;
  return "anon";
}

const num = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const optNum = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export type CostSource =
  | "snapshot"
  | "variant_override"
  | "product_stitched"
  | "product_unstitched"
  | "backfill"
  | "manual"
  | "missing";

export type ResolvedUnitCost = {
  unitCost: number | null;
  source: CostSource;
};

function validCostValue(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

/**
 * Resolves an order item's unit cost with strict precedence:
 * 1. Existing order_item_costs snapshot
 * 2. Variant cost_override
 * 3. Product cost_stitched / cost_unstitched based on stitching option
 */
export function resolveItemUnitCost(params: {
  stitching: "unstitched" | "stitched" | string;
  snapshotUnitCost?: number | string | null;
  variantCostOverride?: number | string | null;
  productCostUnstitched?: number | string | null;
  productCostStitched?: number | string | null;
}): ResolvedUnitCost {
  const snap = validCostValue(params.snapshotUnitCost);
  if (snap !== null) return { unitCost: snap, source: "snapshot" };

  const variantOverride = validCostValue(params.variantCostOverride);
  if (variantOverride !== null) return { unitCost: variantOverride, source: "variant_override" };

  if (params.stitching === "stitched") {
    const stitched = validCostValue(params.productCostStitched);
    if (stitched !== null) return { unitCost: stitched, source: "product_stitched" };
  } else {
    const unstitched = validCostValue(params.productCostUnstitched);
    if (unstitched !== null) return { unitCost: unstitched, source: "product_unstitched" };
  }

  return { unitCost: null, source: "missing" };
}

export function pctDelta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
}

// ============================================================================
// RAW INPUT TYPES FOR COMPUTATION
// ============================================================================

export type RawOrderItem = {
  id: string;
  order_id?: string;
  product_id?: string | null;
  variant_id?: string | null;
  product_slug: string;
  product_name: string;
  stitching: string;
  size?: string | null;
  unit_price: number | string;
  quantity: number | string;
  image_url?: string | null;
};

export type RawOrder = {
  id: string;
  order_number: string;
  user_id?: string | null;
  customer_name: string;
  phone: string;
  email?: string | null;
  city: string;
  district: string;
  subtotal: number | string;
  delivery_fee: number | string;
  coupon_code?: string | null;
  discount_amount?: number | string | null;
  total: number | string;
  payment_method: string;
  payment_id?: string | null;
  bank_slip_reference?: string | null;
  advance_deposit?: number | string | null;
  payment_proof_path?: string | null;
  payment_proof_confirmed_at?: string | null;
  refund_amount?: number | string | null;
  status: string;
  created_at: string;
  order_items?: RawOrderItem[];
};

export type RawVariant = {
  id?: string;
  stitching: string;
  size: string;
  price_override?: number | string | null;
  stock: number | string;
  is_active?: boolean;
  cost_override?: number | string | null;
};

export type RawProduct = {
  id?: string;
  slug: string;
  name: string;
  categories: string[];
  subcategory?: string | null;
  colour: string;
  fabric: string;
  price_unstitched?: number | string | null;
  price_stitched?: number | string | null;
  was_price_unstitched?: number | string | null;
  was_price_stitched?: number | string | null;
  cost_unstitched?: number | string | null;
  cost_stitched?: number | string | null;
  colour_group?: string | null;
  sizes?: string[];
  stock: number | string;
  is_active?: boolean;
  is_ready_to_wear?: boolean;
  product_variants?: RawVariant[];
};

export type RawCategory = {
  slug: string;
  name: string;
};

export type RawCoupon = {
  code: string;
  discount_type: string;
};

export type OrderItemCostSnapshot = {
  order_item_id: string;
  unit_cost: number | string | null;
  cost_source?: string;
};

export type CustomerOrderRef = {
  id: string;
  user_id?: string | null;
  phone?: string | null;
  email?: string | null;
  status: string;
  created_at: string;
};

export type ComputeInsightsInput = {
  range: ResolvedDateRange;
  scope: OrderScope;
  orders: RawOrder[]; // covers [prevStartIso, endIso]
  itemCostSnapshots: OrderItemCostSnapshot[];
  products: RawProduct[];
  categories: RawCategory[];
  coupons: RawCoupon[];
  expenses: OperatingExpense[]; // covers [prevStartDate, endDate]
  financeSettings: FinanceSettings;
  allCustomerOrders: CustomerOrderRef[];
  recent60dProductSlugs: Set<string>;
};

const STATUS_LABELS: Record<string, string> = {
  pending: "New / Pending",
  awaiting_bank_slip: "Awaiting Bank Slip",
  paid: "Paid",
  confirmed: "Confirmed / To Pack",
  shipped: "Shipped",
  delivered: "Delivered",
  partially_refunded: "Partially Refunded",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

export function computeInsightsReport(input: ComputeInsightsInput): InsightsReport {
  const {
    range,
    scope,
    orders,
    itemCostSnapshots,
    products,
    categories,
    coupons,
    expenses,
    financeSettings,
    allCustomerOrders,
    recent60dProductSlugs,
  } = input;

  const snapshotMap = new Map<string, number | null>();
  for (const s of itemCostSnapshots) {
    snapshotMap.set(s.order_item_id, optNum(s.unit_cost));
  }

  const productById = new Map<string, RawProduct>();
  const productBySlug = new Map<string, RawProduct>();
  const variantById = new Map<string, RawVariant>();

  for (const p of products) {
    if (p.id) productById.set(p.id, p);
    productBySlug.set(p.slug, p);
    for (const v of p.product_variants ?? []) {
      if (v.id) variantById.set(v.id, v);
    }
  }

  const categoryNameMap = new Map<string, string>();
  for (const c of categories) {
    categoryNameMap.set(c.slug, c.name);
  }

  const couponTypeMap = new Map<string, string>();
  for (const c of coupons) {
    couponTypeMap.set(c.code.toUpperCase(), c.discount_type);
  }

  function resolveCost(item: RawOrderItem): number | null {
    const snap = snapshotMap.get(item.id);
    if (snap !== undefined && snap !== null) return snap;

    const variant = item.variant_id ? variantById.get(item.variant_id) : undefined;
    const vCost = optNum(variant?.cost_override);
    if (vCost !== null) return vCost;

    const prod = (item.product_id ? productById.get(item.product_id) : undefined) ?? productBySlug.get(item.product_slug);
    if (!prod) return null;
    return item.stitching === "stitched" ? optNum(prod.cost_stitched) : optNum(prod.cost_unstitched);
  }

  function decomposeOrder(o: RawOrder) {
    const sub = num(o.subtotal);
    const del = num(o.delivery_fee);
    const disc = num(o.discount_amount);
    const tot = num(o.total);
    const ref = num(o.refund_amount);
    const isFullyRefunded = o.status === "refunded" || (ref > 0 && ref >= tot);

    const couponType = o.coupon_code ? couponTypeMap.get(o.coupon_code.toUpperCase()) : undefined;
    const deliveryDiscount = couponType === "free_delivery" ? Math.min(disc, del) : 0;
    const productDiscount = Math.max(0, disc - deliveryDiscount);
    const deliveryBeforeRefund = Math.max(0, del - deliveryDiscount);
    const productBeforeRefund = Math.max(0, sub - productDiscount);

    let productRefund: number;
    let deliveryRefund: number;
    let netProductRevenue: number;
    let netDeliveryBilled: number;
    let netOrder: number;

    if (isFullyRefunded) {
      productRefund = productBeforeRefund;
      deliveryRefund = deliveryBeforeRefund;
      netProductRevenue = 0;
      netDeliveryBilled = 0;
      netOrder = 0;
    } else {
      productRefund = Math.min(ref, productBeforeRefund);
      deliveryRefund = Math.min(Math.max(0, ref - productRefund), deliveryBeforeRefund);
      netProductRevenue = productBeforeRefund - productRefund;
      netDeliveryBilled = deliveryBeforeRefund - deliveryRefund;
      netOrder = Math.max(0, tot - ref);
    }

    const items = o.order_items ?? [];
    const pieces = items.reduce((sum, it) => sum + num(it.quantity), 0);
    const itemGrossTotal = items.reduce((s, it) => s + num(it.unit_price) * num(it.quantity), 0);
    const netFactor = itemGrossTotal > 0 ? Math.min(1, netProductRevenue / itemGrossTotal) : 1;

    return {
      sub,
      del,
      disc,
      tot,
      ref,
      isFullyRefunded,
      couponType,
      deliveryDiscount,
      productDiscount,
      deliveryBeforeRefund,
      productBeforeRefund,
      productRefund,
      deliveryRefund,
      netProductRevenue,
      netDeliveryBilled,
      netOrder,
      items,
      pieces,
      itemGrossTotal,
      netFactor,
    };
  }

  const currentOrdersAll = orders.filter((o) => o.created_at >= range.startIso && o.created_at <= range.endIso);
  const prevOrdersAll = orders.filter((o) => o.created_at >= range.prevStartIso && o.created_at < range.startIso);

  const currentExpenses = expenses.filter((e) => e.expense_date >= range.startDate && e.expense_date <= range.endDate);
  const prevExpenses = expenses.filter((e) => e.expense_date >= range.prevStartDate && e.expense_date <= range.prevEndDate);

  function summarizePeriod(periodOrders: RawOrder[], periodExpenses: OperatingExpense[]) {
    const scoped = periodOrders.filter((o) => orderInScope(o.status, scope));

    let grossProductSales = 0;
    let promoDiscounts = 0;
    let refunds = 0;
    let productRefunds = 0;
    let deliveryRefunds = 0;
    let deliveryBilled = 0;
    let netRevenue = 0;
    let cogs = 0;
    let costedGrossSales = 0;
    let uncostedGrossSales = 0;
    let costedNetSales = 0;
    let uncostedNetSales = 0;
    let costedUnits = 0;
    let estCourierCost = 0;
    let gatewayFees = 0;
    let packagingCost = 0;
    let costedDeliveryBilled = 0;
    let costedCourierCost = 0;
    let costedGatewayFees = 0;
    let costedPackagingCost = 0;
    let freeDeliveryThresholdOrders = 0;
    let freeDeliveryThresholdWaived = 0;
    let freeDeliveryCouponOrders = 0;
    let freeDeliveryCouponWaived = 0;

    for (const o of scoped) {
      const fin = decomposeOrder(o);

      grossProductSales += fin.sub;
      promoDiscounts += fin.productDiscount;
      refunds += fin.ref;
      productRefunds += fin.productRefund;
      deliveryRefunds += fin.deliveryRefund;
      deliveryBilled += fin.netDeliveryBilled;
      netRevenue += fin.netOrder;

      // Delivery waiver tracking
      const estimatedFullDelivery =
        fin.pieces > 0
          ? financeSettings.courier_first_piece + financeSettings.courier_extra_piece * (fin.pieces - 1)
          : 0;
      if (!fin.isFullyRefunded && fin.pieces > 0) {
        if (fin.sub >= FREE_DELIVERY_FROM && fin.del === 0) {
          freeDeliveryThresholdOrders += 1;
          freeDeliveryThresholdWaived += estimatedFullDelivery;
        } else if (fin.couponType === "free_delivery" && (fin.deliveryDiscount > 0 || fin.del === 0)) {
          freeDeliveryCouponOrders += 1;
          freeDeliveryCouponWaived += fin.deliveryDiscount > 0 ? fin.deliveryDiscount : estimatedFullDelivery;
        }
      }

      if (!fin.isFullyRefunded) {
        // Variable fulfillment/payment costs only apply to non-fully-refunded orders
        const orderCourier =
          fin.pieces > 0
            ? financeSettings.courier_first_piece +
              financeSettings.courier_extra_piece * (fin.pieces - 1) +
              (o.payment_method === "cod" ? financeSettings.cod_extra_fee : 0)
            : 0;
        const orderPkg = financeSettings.packaging_cost_per_order;
        const orderGateway =
          o.payment_method === "card" ? fin.netOrder * (financeSettings.card_fee_pct / 100) : 0;

        estCourierCost += orderCourier;
        packagingCost += orderPkg;
        gatewayFees += orderGateway;

        let orderCostedGross = 0;
        for (const it of fin.items) {
          const qty = num(it.quantity);
          const lineGross = num(it.unit_price) * qty;
          const lineNet = lineGross * fin.netFactor;
          const unitCost = resolveCost(it);
          if (unitCost !== null) {
            cogs += unitCost * qty;
            costedGrossSales += lineGross;
            costedNetSales += lineNet;
            orderCostedGross += lineGross;
            costedUnits += qty;
          } else {
            uncostedGrossSales += lineGross;
            uncostedNetSales += lineNet;
          }
        }

        const costedShare = fin.itemGrossTotal > 0 ? orderCostedGross / fin.itemGrossTotal : 0;
        costedDeliveryBilled += fin.netDeliveryBilled * costedShare;
        costedCourierCost += orderCourier * costedShare;
        costedGatewayFees += orderGateway * costedShare;
        costedPackagingCost += orderPkg * costedShare;
      }
    }

    const totalProductSales = costedGrossSales + uncostedGrossSales;
    const costCoveragePct = totalProductSales > 0 ? (costedGrossSales / totalProductSales) * 100 : 100;
    const netProductSales = Math.max(0, grossProductSales - promoDiscounts - productRefunds);
    const uncostedProductSales = Math.max(0, netProductSales - costedNetSales);
    const grossProfit = costedNetSales - cogs;
    const grossMarginPct = costedNetSales > 0 ? (grossProfit / costedNetSales) * 100 : null;

    const operatingExpenses = periodExpenses.reduce((sum, e) => sum + num(e.amount), 0);
    const deliveryNet = deliveryBilled - estCourierCost;
    const estNetProfit = grossProfit + deliveryBilled - estCourierCost - gatewayFees - packagingCost - operatingExpenses;

    let netMarginPct: number | null = null;
    if (costedUnits > 0) {
      const costedNetRevenue = costedNetSales + costedDeliveryBilled;
      const opexShare = netProductSales > 0 ? Math.min(1, costedNetSales / netProductSales) : 1;
      const costedEstNetProfit =
        grossProfit +
        costedDeliveryBilled -
        costedCourierCost -
        costedGatewayFees -
        costedPackagingCost -
        operatingExpenses * opexShare;
      netMarginPct = costedNetRevenue > 0 ? (costedEstNetProfit / costedNetRevenue) * 100 : null;
    }

    const orderCount = scoped.length;
    const aov = orderCount > 0 ? netRevenue / orderCount : 0;

    return {
      scoped,
      grossProductSales,
      promoDiscounts,
      refunds,
      productRefunds,
      deliveryRefunds,
      netProductSales,
      uncostedProductSales,
      deliveryBilled,
      netRevenue,
      cogs,
      costedGrossSales,
      uncostedGrossSales,
      costedNetSales,
      uncostedNetSales,
      costedUnits,
      costCoveragePct,
      grossProfit,
      grossMarginPct,
      estCourierCost,
      deliveryNet,
      gatewayFees,
      packagingCost,
      operatingExpenses,
      estNetProfit,
      netMarginPct,
      orderCount,
      aov,
      freeDeliveryThresholdOrders,
      freeDeliveryThresholdWaived,
      freeDeliveryCouponOrders,
      freeDeliveryCouponWaived,
    };
  }

  const cur = summarizePeriod(currentOrdersAll, currentExpenses);
  const prev = summarizePeriod(prevOrdersAll, prevExpenses);

  const pendingCount = currentOrdersAll.filter((o) =>
    ["pending", "awaiting_bank_slip", "paid"].includes(o.status),
  ).length;
  const cancelledCount = currentOrdersAll.filter((o) => o.status === "cancelled").length;

  // ==========================================================================
  // UNCOSTED SOLD ITEMS LIST
  // ==========================================================================
  const uncostedMap = new Map<string, UncostedSoldItem>();
  for (const o of cur.scoped) {
    const fin = decomposeOrder(o);
    if (fin.isFullyRefunded) continue;
    for (const it of fin.items) {
      if (resolveCost(it) !== null) continue;
      const key = `${it.product_slug}::${it.stitching}::${it.size ?? ""}`;
      const existing = uncostedMap.get(key) ?? {
        productId: it.product_id ?? productBySlug.get(it.product_slug)?.id ?? null,
        slug: it.product_slug,
        name: it.product_name,
        stitching: it.stitching,
        size: it.size ?? null,
        units: 0,
        revenue: 0,
      };
      const qty = num(it.quantity);
      existing.units += qty;
      existing.revenue += num(it.unit_price) * qty;
      uncostedMap.set(key, existing);
    }
  }
  const uncostedItems = Array.from(uncostedMap.values()).sort((a, b) => b.revenue - a.revenue);

  // ==========================================================================
  // TIMELINE BUCKETS
  // ==========================================================================
  const bucketMap = new Map<string, TimelineBucket>();
  const bucketOrder: string[] = [];

  function initBucket(key: string, label: string) {
    if (!bucketMap.has(key)) {
      bucketOrder.push(key);
      bucketMap.set(key, {
        key,
        label,
        netRevenue: 0,
        cogs: 0,
        grossProfit: 0,
        operatingExpenses: 0,
        estNetProfit: 0,
        advanceDeposits: 0,
        cardCollected: 0,
        bankCollected: 0,
        codBalanceDue: 0,
        discounts: 0,
        refunds: 0,
        deliveryBilled: 0,
        orders: 0,
        aov: 0,
      });
    }
  }

  if (range.granularity === "hour") {
    for (let h = 0; h < 24; h++) {
      const key = String(h).padStart(2, "0");
      initBucket(key, `${key}:00`);
    }
  } else if (range.granularity === "day") {
    let cursor = range.startDate;
    while (cursor <= range.endDate) {
      const { m, d } = parseYmd(cursor);
      initBucket(cursor, `${d} ${SHORT_MONTHS[m - 1]}`);
      cursor = addDaysYmd(cursor, 1);
    }
  } else {
    const startP = parseYmd(range.startDate);
    const endP = parseYmd(range.endDate);
    let cy = startP.y;
    let cm = startP.m;
    while (cy < endP.y || (cy === endP.y && cm <= endP.m)) {
      const key = `${cy}-${String(cm).padStart(2, "0")}`;
      initBucket(key, SHORT_MONTHS[cm - 1]);
      cm += 1;
      if (cm > 12) {
        cm = 1;
        cy += 1;
      }
    }
  }

  function bucketKeyForIso(iso: string): string {
    const parts = toSlDateParts(iso);
    if (range.granularity === "hour") return String(parts.hour).padStart(2, "0");
    if (range.granularity === "day") return parts.ymd;
    return parts.ym;
  }

  for (const o of cur.scoped) {
    const bKey = bucketKeyForIso(o.created_at);
    const bucket = bucketMap.get(bKey);
    if (!bucket) continue;

    const fin = decomposeOrder(o);

    bucket.orders += 1;
    bucket.netRevenue += fin.netOrder;
    bucket.discounts += fin.productDiscount;
    bucket.refunds += fin.ref;
    bucket.deliveryBilled += fin.netDeliveryBilled;

    if (o.payment_method === "card") {
      bucket.cardCollected += fin.netOrder;
    } else if (o.payment_method === "bank") {
      if (["confirmed", "shipped", "delivered", "partially_refunded"].includes(o.status)) {
        bucket.bankCollected += fin.netOrder;
      }
    } else if (o.payment_method === "cod") {
      bucket.advanceDeposits += Math.min(fin.netOrder, num(o.advance_deposit));
      bucket.codBalanceDue += getCodBalanceDue(o);
    }

    if (!fin.isFullyRefunded) {
      const courier =
        fin.pieces > 0
          ? financeSettings.courier_first_piece +
            financeSettings.courier_extra_piece * (fin.pieces - 1) +
            (o.payment_method === "cod" ? financeSettings.cod_extra_fee : 0)
          : 0;
      const gateway = o.payment_method === "card" ? fin.netOrder * (financeSettings.card_fee_pct / 100) : 0;
      const pkg = financeSettings.packaging_cost_per_order;

      let orderCogs = 0;
      let orderCostedNet = 0;
      for (const it of fin.items) {
        const qty = num(it.quantity);
        const unitCost = resolveCost(it);
        if (unitCost !== null) {
          orderCogs += unitCost * qty;
          orderCostedNet += num(it.unit_price) * qty * fin.netFactor;
        }
      }
      const orderGp = orderCostedNet - orderCogs;
      bucket.cogs += orderCogs;
      bucket.grossProfit += orderGp;
      bucket.estNetProfit += orderGp + fin.netDeliveryBilled - courier - gateway - pkg;
    }
  }

  for (const exp of currentExpenses) {
    const bKey =
      range.granularity === "hour"
        ? "00"
        : range.granularity === "day"
          ? exp.expense_date
          : exp.expense_date.slice(0, 7);
    const bucket = bucketMap.get(bKey);
    if (bucket) {
      bucket.operatingExpenses += num(exp.amount);
      bucket.estNetProfit -= num(exp.amount);
    }
  }

  const timeline = bucketOrder.map((k) => {
    const b = bucketMap.get(k)!;
    return {
      ...b,
      netRevenue: Math.round(b.netRevenue),
      cogs: Math.round(b.cogs),
      grossProfit: Math.round(b.grossProfit),
      operatingExpenses: Math.round(b.operatingExpenses),
      estNetProfit: Math.round(b.estNetProfit),
      advanceDeposits: Math.round(b.advanceDeposits),
      cardCollected: Math.round(b.cardCollected),
      bankCollected: Math.round(b.bankCollected),
      codBalanceDue: Math.round(b.codBalanceDue),
      discounts: Math.round(b.discounts),
      refunds: Math.round(b.refunds),
      deliveryBilled: Math.round(b.deliveryBilled),
      aov: b.orders > 0 ? Math.round(b.netRevenue / b.orders) : 0,
    };
  });

  // ==========================================================================
  // ORDER STATUS FUNNEL & CHECKOUT HOLD DROP-OFF
  // ==========================================================================
  const funnelStatuses = [
    "pending",
    "awaiting_bank_slip",
    "paid",
    "confirmed",
    "shipped",
    "delivered",
    "partially_refunded",
    "refunded",
    "cancelled",
  ];
  const funnelRelevant = currentOrdersAll.filter((o) => funnelStatuses.includes(o.status));
  const totalPlaced = funnelRelevant.length;
  const statusFunnelRows: StatusFunnelRow[] = funnelStatuses
    .map((status) => {
      const matching = funnelRelevant.filter((o) => o.status === status);
      return {
        status,
        label: STATUS_LABELS[status] ?? status,
        count: matching.length,
        value: matching.reduce((s, o) => s + num(o.total), 0),
        sharePct: totalPlaced > 0 ? (matching.length / totalPlaced) * 100 : 0,
      };
    })
    .filter((r) => r.count > 0);

  const cancelledTotal = funnelRelevant.filter((o) => o.status === "cancelled").length;
  const refundedTotal = funnelRelevant.filter((o) =>
    ["refunded", "partially_refunded"].includes(o.status),
  ).length;
  const cancellationRatePct = totalPlaced > 0 ? (cancelledTotal / totalPlaced) * 100 : 0;
  const refundRatePct = totalPlaced > 0 ? (refundedTotal / totalPlaced) * 100 : 0;

  // Checkout hold & payment drop-off
  const cardOrders = currentOrdersAll.filter((o) => o.payment_method === "card");
  const cardPaid = cardOrders.filter((o) => !["payment_pending", "payment_processing", "cancelled", "processing_failed"].includes(o.status)).length;
  const cardAbandonedHolds = cardOrders.filter(
    (o) => o.status === "payment_pending" || (o.status === "cancelled" && !o.payment_id),
  ).length;
  const cardInitiated = cardOrders.length;
  const cardConversionPct = cardInitiated > 0 ? (cardPaid / cardInitiated) * 100 : null;

  const bankOrders = currentOrdersAll.filter((o) => o.payment_method === "bank");
  const bankProofSubmitted = bankOrders.filter(
    (o) => Boolean(o.payment_proof_path) || CONFIRMED_PLUS_STATUSES.has(o.status),
  ).length;
  const bankInitiated = bankOrders.length;
  const bankProofConversionPct = bankInitiated > 0 ? (bankProofSubmitted / bankInitiated) * 100 : null;

  const bankVerifiedDurations = bankOrders
    .filter((o) => o.payment_proof_confirmed_at)
    .map((o) => (new Date(o.payment_proof_confirmed_at!).getTime() - new Date(o.created_at).getTime()) / 60000)
    .filter((m) => Number.isFinite(m) && m >= 0);
  const avgBankVerificationMinutes =
    bankVerifiedDurations.length > 0
      ? bankVerifiedDurations.reduce((a, b) => a + b, 0) / bankVerifiedDurations.length
      : null;

  const processingFailedCount = currentOrdersAll.filter((o) => o.status === "processing_failed").length;

  // ==========================================================================
  // INVENTORY VALUATION, STITCHING MIX, SIZE DEMAND, DEAD STOCK & LOW STOCK
  // ==========================================================================
  let stockValueAtCost = 0;
  let stockValueAtRetail = 0;
  let potentialGrossProfit = 0;
  let costedRetailValue = 0;
  let totalUnitsOnHand = 0;
  let costedSkuCount = 0;
  let totalSkuCount = 0;

  const sizeDemandMap = new Map<string, { unitsSold: number; revenue: number; stockOnHand: number }>();
  const allKnownSizes = [...SIZES, ...DENIM_SIZES, ...FREE_SIZES];
  for (const sz of allKnownSizes) {
    sizeDemandMap.set(sz, { unitsSold: 0, revenue: 0, stockOnHand: 0 });
  }

  const brokenSizeProducts: BrokenSizeProduct[] = [];
  const deadStock: DeadStockRow[] = [];
  const lowStock: LowStockRow[] = [];

  for (const p of products) {
    if (p.is_active === false) continue;

    const activeVariants = (p.product_variants ?? []).filter((v) => v.is_active !== false);
    const pStock = num(p.stock);
    totalUnitsOnHand += pStock;

    let productRetailVal = 0;
    let productCostVal = 0;
    let productHasFullCost = true;

    if (activeVariants.length > 0) {
      for (const v of activeVariants) {
        const vStock = Math.max(0, num(v.stock));
        const retail =
          optNum(v.price_override) ??
          (v.stitching === "stitched" ? num(p.price_stitched) : num(p.price_unstitched));
        const cost =
          optNum(v.cost_override) ??
          (v.stitching === "stitched" ? optNum(p.cost_stitched) : optNum(p.cost_unstitched));

        totalSkuCount += 1;
        if (cost !== null) costedSkuCount += 1;
        else if (vStock > 0) productHasFullCost = false;

        stockValueAtRetail += vStock * retail;
        productRetailVal += vStock * retail;
        if (cost !== null) {
          stockValueAtCost += vStock * cost;
          productCostVal += vStock * cost;
          costedRetailValue += vStock * retail;
          potentialGrossProfit += vStock * (retail - cost);
        }

        if (v.stitching === "stitched" && v.size && v.size !== "-") {
          const curSz = sizeDemandMap.get(v.size) ?? { unitsSold: 0, revenue: 0, stockOnHand: 0 };
          curSz.stockOnHand += vStock;
          sizeDemandMap.set(v.size, curSz);
        }

        if (vStock <= 5) {
          lowStock.push({
            productId: p.id ?? null,
            slug: p.slug,
            name: p.name,
            colour: p.colour,
            stitching: v.stitching === "stitched" ? "stitched" : "unstitched",
            size: v.size || "-",
            stock: vStock,
            unitCost: cost,
            restockTarget: 10,
            restockUnitsNeeded: Math.max(0, 10 - vStock),
            estRestockCost: cost !== null ? Math.max(0, 10 - vStock) * cost : null,
          });
        }
      }

      // Broken size run detection for stitched garments (M, L, XL, XXL, 3XL)
      const stitchedVariants = activeVariants.filter((v) => v.stitching === "stitched" && v.size !== "-");
      const stitchedTotal = stitchedVariants.reduce((s, v) => s + Math.max(0, num(v.stock)), 0);
      if (stitchedTotal > 0 && stitchedVariants.some((v) => (SIZES as readonly string[]).includes(v.size))) {
        const core = ["M", "L"];
        const missingCore = core.filter((sz) => {
          const row = stitchedVariants.find((v) => v.size === sz);
          return !row || num(row.stock) <= 0;
        });
        if (missingCore.length > 0) {
          brokenSizeProducts.push({
            productId: p.id ?? null,
            slug: p.slug,
            name: p.name,
            colour: p.colour,
            totalStock: stitchedTotal,
            missingCoreSizes: missingCore,
            inStockSizes: stitchedVariants.filter((v) => num(v.stock) > 0).map((v) => `${v.size} (${num(v.stock)})`),
          });
        }
      }
    } else {
      // Products without variant rows
      const isStitchedFallback = p.price_stitched != null;
      const retail = isStitchedFallback ? num(p.price_stitched) : num(p.price_unstitched);
      const cost = isStitchedFallback ? optNum(p.cost_stitched) : optNum(p.cost_unstitched);
      totalSkuCount += 1;
      if (cost !== null) costedSkuCount += 1;
      else if (pStock > 0) productHasFullCost = false;

      stockValueAtRetail += pStock * retail;
      productRetailVal = pStock * retail;
      if (cost !== null) {
        stockValueAtCost += pStock * cost;
        productCostVal = pStock * cost;
        costedRetailValue += pStock * retail;
        potentialGrossProfit += pStock * (retail - cost);
      }

      if (pStock <= 5) {
        lowStock.push({
          productId: p.id ?? null,
          slug: p.slug,
          name: p.name,
          colour: p.colour,
          stitching: p.price_stitched != null ? "stitched" : "unstitched",
          size: "-",
          stock: pStock,
          unitCost: cost,
          restockTarget: 10,
          restockUnitsNeeded: Math.max(0, 10 - pStock),
          estRestockCost: cost !== null ? Math.max(0, 10 - pStock) * cost : null,
        });
      }
    }

    if (pStock > 0 && !recent60dProductSlugs.has(p.slug)) {
      deadStock.push({
        productId: p.id ?? null,
        slug: p.slug,
        name: p.name,
        colour: p.colour,
        fabric: p.fabric,
        stock: pStock,
        retailValue: productRetailVal,
        costValue: productHasFullCost ? productCostVal : null,
        capitalTiedUp: productHasFullCost ? productCostVal : productRetailVal,
        hasCost: productHasFullCost,
      });
    }
  }

  deadStock.sort((a, b) => b.capitalTiedUp - a.capitalTiedUp);
  lowStock.sort((a, b) => a.stock - b.stock || b.restockUnitsNeeded - a.restockUnitsNeeded);

  const skuCostCoveragePct = totalSkuCount > 0 ? (costedSkuCount / totalSkuCount) * 100 : 100;
  const projectedMarginPct = costedRetailValue > 0 ? (potentialGrossProfit / costedRetailValue) * 100 : null;

  // ==========================================================================
  // PRODUCT PROFITABILITY, STITCHING MIX, CATEGORY / FABRIC / SUBCATEGORY / COLOUR GROUP
  // ==========================================================================
  const prodStatsMap = new Map<
    string,
    {
      productId: string | null;
      slug: string;
      name: string;
      colour: string;
      fabric: string;
      categories: string[];
      subcategory: string | null;
      units: number;
      revenue: number;
      cogs: number;
      costedRevenue: number;
      costedGrossRevenue: number;
      costedUnits: number;
      totalGrossRevenue: number;
    }
  >();

  type AccGroup = {
    key: string;
    label: string;
    units: number;
    revenue: number;
    cogs: number;
    costedRevenue: number;
    costedUnits: number;
  };
  const catAcc = new Map<string, AccGroup>();
  const fabAcc = new Map<string, AccGroup>();
  const subAcc = new Map<string, AccGroup>();
  const grpAcc = new Map<string, AccGroup>();

  function addAcc(
    map: Map<string, AccGroup>,
    key: string,
    label: string,
    units: number,
    rev: number,
    cogsVal: number,
    costedRevVal: number,
    costedUnitsVal: number,
  ) {
    const curG = map.get(key) ?? {
      key,
      label,
      units: 0,
      revenue: 0,
      cogs: 0,
      costedRevenue: 0,
      costedUnits: 0,
    };
    curG.units += units;
    curG.revenue += rev;
    curG.cogs += cogsVal;
    curG.costedRevenue += costedRevVal;
    curG.costedUnits += costedUnitsVal;
    map.set(key, curG);
  }

  const stitchStats = {
    unstitched: { units: 0, revenue: 0, cogs: 0, costedNet: 0, costedGross: 0, costedUnits: 0, totalGross: 0 },
    stitched: { units: 0, revenue: 0, cogs: 0, costedNet: 0, costedGross: 0, costedUnits: 0, totalGross: 0 },
  };

  let fullPriceUnits = 0;
  let fullPriceRevenue = 0;
  let fullPriceCogs = 0;
  let fullPriceCostedRev = 0;
  let fullPriceCostedUnits = 0;
  let markdownUnits = 0;
  let markdownRevenue = 0;
  let markdownCogs = 0;
  let markdownCostedRev = 0;
  let markdownCostedUnits = 0;
  let saleMarkdownSavings = 0;

  for (const o of cur.scoped) {
    const fin = decomposeOrder(o);
    if (fin.isFullyRefunded) continue;

    for (const it of fin.items) {
      const qty = num(it.quantity);
      const unitPrice = num(it.unit_price);
      const grossLine = unitPrice * qty;
      const netLine = grossLine * fin.netFactor;
      const unitCost = resolveCost(it);
      const lineCogs = unitCost !== null ? unitCost * qty : 0;
      const lineCostedNet = unitCost !== null ? netLine : 0;
      const lineCostedUnits = unitCost !== null ? qty : 0;

      const prod =
        (it.product_id ? productById.get(it.product_id) : undefined) ?? productBySlug.get(it.product_slug);

      // Product profitability row
      const pEntry = prodStatsMap.get(it.product_slug) ?? {
        productId: prod?.id ?? it.product_id ?? null,
        slug: it.product_slug,
        name: prod?.name ?? it.product_name.split(" — ")[0],
        colour: prod?.colour ?? "",
        fabric: prod?.fabric ?? "Unspecified",
        categories: prod?.categories ?? [],
        subcategory: prod?.subcategory ?? null,
        units: 0,
        revenue: 0,
        cogs: 0,
        costedRevenue: 0,
        costedGrossRevenue: 0,
        costedUnits: 0,
        totalGrossRevenue: 0,
      };
      pEntry.units += qty;
      pEntry.revenue += netLine;
      pEntry.totalGrossRevenue += grossLine;
      if (unitCost !== null) {
        pEntry.cogs += lineCogs;
        pEntry.costedRevenue += lineCostedNet;
        pEntry.costedGrossRevenue += grossLine;
        pEntry.costedUnits += qty;
      }
      prodStatsMap.set(it.product_slug, pEntry);

      // Stitching mix
      const stKey = it.stitching === "stitched" ? "stitched" : "unstitched";
      stitchStats[stKey].units += qty;
      stitchStats[stKey].revenue += netLine;
      stitchStats[stKey].totalGross += grossLine;
      if (unitCost !== null) {
        stitchStats[stKey].cogs += lineCogs;
        stitchStats[stKey].costedNet += lineCostedNet;
        stitchStats[stKey].costedGross += grossLine;
        stitchStats[stKey].costedUnits += qty;
      }

      // Size demand
      if (stKey === "stitched" && it.size && it.size !== "-") {
        const curSz = sizeDemandMap.get(it.size) ?? { unitsSold: 0, revenue: 0, stockOnHand: 0 };
        curSz.unitsSold += qty;
        curSz.revenue += netLine;
        sizeDemandMap.set(it.size, curSz);
      }

      // Markdown vs full price
      const wasPrice = prod
        ? stKey === "stitched"
          ? optNum(prod.was_price_stitched)
          : optNum(prod.was_price_unstitched)
        : null;
      if (wasPrice !== null && wasPrice > unitPrice) {
        markdownUnits += qty;
        markdownRevenue += netLine;
        saleMarkdownSavings += (wasPrice - unitPrice) * qty;
        if (unitCost !== null) {
          markdownCogs += lineCogs;
          markdownCostedRev += lineCostedNet;
          markdownCostedUnits += qty;
        }
      } else {
        fullPriceUnits += qty;
        fullPriceRevenue += netLine;
        if (unitCost !== null) {
          fullPriceCogs += lineCogs;
          fullPriceCostedRev += lineCostedNet;
          fullPriceCostedUnits += qty;
        }
      }

      // Groupings
      const prodCats = prod?.categories?.length ? [...prod.categories] : ["uncategorized"];
      if (prod?.is_ready_to_wear && !prodCats.includes("ready-to-wear")) {
        prodCats.push("ready-to-wear");
      }
      const primaryCat = prodCats[0];
      addAcc(
        catAcc,
        primaryCat,
        categoryNameMap.get(primaryCat) ?? primaryCat,
        qty,
        netLine,
        lineCogs,
        lineCostedNet,
        lineCostedUnits,
      );

      const fabric = prod?.fabric?.trim() || "Unspecified";
      addAcc(fabAcc, fabric.toLowerCase(), fabric, qty, netLine, lineCogs, lineCostedNet, lineCostedUnits);

      const sub = prod?.subcategory?.trim() || "General";
      addAcc(subAcc, sub.toLowerCase(), sub, qty, netLine, lineCogs, lineCostedNet, lineCostedUnits);

      const cgKey = prod?.colour_group || `single:${it.product_slug}`;
      const cgLabel = prod?.colour_group
        ? `${(prod.name || it.product_name).replace(/\s*\([^)]*\)\s*$/, "")} (colour family)`
        : prod?.name ?? it.product_name.split(" — ")[0];
      addAcc(grpAcc, cgKey, cgLabel, qty, netLine, lineCogs, lineCostedNet, lineCostedUnits);
    }
  }

  const topProducts: ProductProfitabilityRow[] = Array.from(prodStatsMap.values()).map((r) => {
    const prod = productBySlug.get(r.slug);
    const hasCost = r.costedUnits > 0;
    const gp = hasCost ? r.costedRevenue - r.cogs : null;
    const marginPct = gp !== null && r.costedRevenue > 0 ? (gp / r.costedRevenue) * 100 : null;
    return {
      productId: r.productId,
      slug: r.slug,
      name: r.name,
      colour: r.colour,
      fabric: r.fabric,
      categories: r.categories,
      subcategory: r.subcategory,
      units: r.units,
      revenue: r.revenue,
      cogs: r.cogs,
      grossProfit: gp,
      marginPct,
      costCoveragePct: r.totalGrossRevenue > 0 ? (r.costedGrossRevenue / r.totalGrossRevenue) * 100 : 100,
      stock: num(prod?.stock),
      isActive: prod?.is_active !== false,
    };
  });

  function finalizeGroup(map: Map<string, AccGroup>): GroupPerformanceRow[] {
    const arr = Array.from(map.values());
    const totalRev = arr.reduce((s, x) => s + x.revenue, 0);
    return arr
      .map((x) => {
        const gp = x.costedUnits > 0 ? x.costedRevenue - x.cogs : null;
        return {
          key: x.key,
          label: x.label,
          units: x.units,
          revenue: x.revenue,
          sharePct: totalRev > 0 ? (x.revenue / totalRev) * 100 : 0,
          cogs: x.cogs,
          grossProfit: gp,
          marginPct: gp !== null && x.costedRevenue > 0 ? (gp / x.costedRevenue) * 100 : null,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }

  const totalStitchRev = stitchStats.unstitched.revenue + stitchStats.stitched.revenue;
  const stitchingMix: StitchingComparisonRow[] = (["stitched", "unstitched"] as const).map((k) => {
    const st = stitchStats[k];
    const gp = st.costedUnits > 0 ? st.costedNet - st.cogs : null;
    return {
      stitching: k,
      label: k === "stitched" ? "Stitched (Ready to Wear)" : "Unstitched (3-Piece)",
      units: st.units,
      revenue: st.revenue,
      sharePct: totalStitchRev > 0 ? (st.revenue / totalStitchRev) * 100 : 0,
      avgUnitPrice: st.units > 0 ? st.revenue / st.units : 0,
      cogs: st.cogs,
      grossProfit: gp,
      marginPct: gp !== null && st.costedNet > 0 ? (gp / st.costedNet) * 100 : null,
      costCoveragePct: st.totalGross > 0 ? (st.costedGross / st.totalGross) * 100 : 100,
    };
  });

  const totalSizeUnits = Array.from(sizeDemandMap.values()).reduce((s, x) => s + x.unitsSold, 0);
  const sizeDemand: SizeDemandRow[] = Array.from(sizeDemandMap.entries())
    .filter(([, v]) => v.unitsSold > 0 || v.stockOnHand > 0)
    .map(([size, v]) => ({
      size,
      unitsSold: v.unitsSold,
      sharePct: totalSizeUnits > 0 ? (v.unitsSold / totalSizeUnits) * 100 : 0,
      revenue: v.revenue,
      stockOnHand: v.stockOnHand,
    }));

  // ==========================================================================
  // CUSTOMERS & RETENTION
  // ==========================================================================
  const earliestOrderByCustomer = new Map<string, string>();
  for (const ref of allCustomerOrders) {
    if (INACTIVE_HOLD_STATUSES.has(ref.status)) continue;
    const key = customerIdentityKey(ref);
    if (key === "anon") continue;
    const prevEarliest = earliestOrderByCustomer.get(key);
    if (!prevEarliest || ref.created_at < prevEarliest) {
      earliestOrderByCustomer.set(key, ref.created_at);
    }
  }

  const periodCustMap = new Map<
    string,
    {
      key: string;
      name: string;
      phone: string;
      email: string | null;
      district: string;
      city: string;
      orders: number;
      netSpend: number;
      cogs: number;
      costedProductNet: number;
      costedUnits: number;
      earliestInPeriod: string;
    }
  >();

  for (const o of cur.scoped) {
    const key = customerIdentityKey(o);
    const existing = periodCustMap.get(key) ?? {
      key,
      name: o.customer_name,
      phone: o.phone,
      email: o.email ?? null,
      district: o.district,
      city: o.city,
      orders: 0,
      netSpend: 0,
      cogs: 0,
      costedProductNet: 0,
      costedUnits: 0,
      earliestInPeriod: o.created_at,
    };
    const fin = decomposeOrder(o);
    existing.orders += 1;
    existing.netSpend += fin.netOrder;
    if (o.created_at < existing.earliestInPeriod) {
      existing.earliestInPeriod = o.created_at;
    }

    if (!fin.isFullyRefunded) {
      for (const it of fin.items) {
        const qty = num(it.quantity);
        const uc = resolveCost(it);
        if (uc !== null) {
          existing.cogs += uc * qty;
          existing.costedProductNet += num(it.unit_price) * qty * fin.netFactor;
          existing.costedUnits += qty;
        }
      }
    }
    periodCustMap.set(key, existing);
  }

  let newCustomers = 0;
  let returningCustomers = 0;
  let returningRevenue = 0;
  const topCustomers: CustomerSummaryRow[] = [];

  for (const c of periodCustMap.values()) {
    const earliestEver = earliestOrderByCustomer.get(c.key);
    // Returning if they had an order BEFORE this period started, or placed 2+ orders in this period
    const hadPriorOrder = Boolean(earliestEver && earliestEver < range.startIso);
    const isReturning = hadPriorOrder || c.orders > 1;
    if (isReturning) {
      returningCustomers += 1;
      returningRevenue += c.netSpend;
    } else {
      newCustomers += 1;
    }

    topCustomers.push({
      key: c.key,
      name: c.name,
      phone: c.phone,
      email: c.email,
      district: c.district,
      city: c.city,
      orders: c.orders,
      netSpend: c.netSpend,
      estGrossProfit: c.costedUnits > 0 ? c.costedProductNet - c.cogs : null,
      isReturning,
    });
  }

  topCustomers.sort((a, b) => b.netSpend - a.netSpend);
  const activeBuyers = newCustomers + returningCustomers;
  const repeatBuyerRatePct = activeBuyers > 0 ? (returningCustomers / activeBuyers) * 100 : 0;
  const returningRevenueSharePct = cur.netRevenue > 0 ? (returningRevenue / cur.netRevenue) * 100 : 0;

  // ==========================================================================
  // GEOGRAPHY & COUPON ROI & COD COMPLIANCE
  // ==========================================================================
  const distMap = new Map<
    string,
    {
      district: string;
      orders: number;
      revenue: number;
      cogs: number;
      costedNet: number;
      costedUnits: number;
      codOrders: number;
      cityCounts: Map<string, number>;
    }
  >();
  const cityMap = new Map<string, { city: string; district: string; orders: number; revenue: number }>();

  const couponAccMap = new Map<
    string,
    {
      code: string;
      discountType: string;
      uses: number;
      revenue: number;
      discountGiven: number;
      cogs: number;
      costedNet: number;
      costedUnits: number;
    }
  >();

  for (const o of cur.scoped) {
    const fin = decomposeOrder(o);

    let orderCogs = 0;
    let orderCostedNet = 0;
    let orderCostedUnits = 0;
    if (!fin.isFullyRefunded) {
      for (const it of fin.items) {
        const qty = num(it.quantity);
        const uc = resolveCost(it);
        if (uc !== null) {
          orderCogs += uc * qty;
          orderCostedNet += num(it.unit_price) * qty * fin.netFactor;
          orderCostedUnits += qty;
        }
      }
    }

    const dName = o.district || "Unspecified";
    const dEntry = distMap.get(dName) ?? {
      district: dName,
      orders: 0,
      revenue: 0,
      cogs: 0,
      costedNet: 0,
      costedUnits: 0,
      codOrders: 0,
      cityCounts: new Map(),
    };
    dEntry.orders += 1;
    dEntry.revenue += fin.netOrder;
    dEntry.cogs += orderCogs;
    dEntry.costedNet += orderCostedNet;
    dEntry.costedUnits += orderCostedUnits;
    if (o.payment_method === "cod") dEntry.codOrders += 1;
    const cName = o.city?.trim() || dName;
    dEntry.cityCounts.set(cName, (dEntry.cityCounts.get(cName) ?? 0) + 1);
    distMap.set(dName, dEntry);

    const cKey = `${cName.toLowerCase()}::${dName}`;
    const cEntry = cityMap.get(cKey) ?? { city: cName, district: dName, orders: 0, revenue: 0 };
    cEntry.orders += 1;
    cEntry.revenue += fin.netOrder;
    cityMap.set(cKey, cEntry);

    if (o.coupon_code) {
      const code = o.coupon_code.toUpperCase();
      const cp = couponAccMap.get(code) ?? {
        code,
        discountType: couponTypeMap.get(code) ?? "promo",
        uses: 0,
        revenue: 0,
        discountGiven: 0,
        cogs: 0,
        costedNet: 0,
        costedUnits: 0,
      };
      cp.uses += 1;
      cp.revenue += fin.netOrder;
      cp.discountGiven += fin.disc;
      cp.cogs += orderCogs;
      cp.costedNet += orderCostedNet;
      cp.costedUnits += orderCostedUnits;
      couponAccMap.set(code, cp);
    }
  }

  const districts: DistrictRow[] = Array.from(distMap.values())
    .map((d) => {
      let topCity = d.district;
      let topCount = -1;
      for (const [city, cnt] of d.cityCounts.entries()) {
        if (cnt > topCount) {
          topCount = cnt;
          topCity = city;
        }
      }
      const gp = d.costedUnits > 0 ? d.costedNet - d.cogs : null;
      return {
        district: d.district,
        topCity,
        orders: d.orders,
        revenue: d.revenue,
        sharePct: cur.netRevenue > 0 ? (d.revenue / cur.netRevenue) * 100 : 0,
        grossProfit: gp,
        codOrders: d.codOrders,
        codPct: d.orders > 0 ? (d.codOrders / d.orders) * 100 : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const topCities = Array.from(cityMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 15);

  const couponRows: CouponRoiRow[] = Array.from(couponAccMap.values())
    .map((c) => {
      const gp = c.costedUnits > 0 ? c.costedNet - c.cogs : null;
      return {
        code: c.code,
        discountType: c.discountType,
        uses: c.uses,
        revenue: c.revenue,
        discountGiven: c.discountGiven,
        grossProfit: gp,
        postDiscountMarginPct: gp !== null && c.costedNet > 0 ? (gp / c.costedNet) * 100 : null,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // COD Deposit Compliance (> Rs 3,000 vs <= Rs 3,000 across all non-hold COD orders + cancelled COD orders)
  const codAllPlaced = currentOrdersAll.filter((o) => o.payment_method === "cod" && o.status !== "payment_pending");
  const codAbove = codAllPlaced.filter((o) => requiresCodDeposit("cod", num(o.total)));
  const codBelow = codAllPlaced.filter((o) => !requiresCodDeposit("cod", num(o.total)));
  const codAboveCancelled = codAbove.filter((o) => o.status === "cancelled").length;
  const codBelowCancelled = codBelow.filter((o) => o.status === "cancelled").length;

  // ==========================================================================
  // CASH FLOW, ADVANCE DEPOSIT LEDGER & 3-CHANNEL PAYMENT MIX
  // ==========================================================================
  let cardCollected = 0;
  let bankVerifiedCollected = 0;
  let bankPendingVerification = 0;
  let codAdvanceDeposits = 0;
  let codCourierDue = 0;
  const advanceLedger: AdvanceLedgerRow[] = [];

  const payMixMap: Record<
    "card" | "bank" | "cod",
    { orders: number; netTotal: number; collectedUpfront: number; courierDue: number; estGatewayFee: number }
  > = {
    card: { orders: 0, netTotal: 0, collectedUpfront: 0, courierDue: 0, estGatewayFee: 0 },
    bank: { orders: 0, netTotal: 0, collectedUpfront: 0, courierDue: 0, estGatewayFee: 0 },
    cod: { orders: 0, netTotal: 0, collectedUpfront: 0, courierDue: 0, estGatewayFee: 0 },
  };

  for (const o of cur.scoped) {
    const netOrder = Math.max(0, num(o.total) - num(o.refund_amount));
    const method: "card" | "bank" | "cod" =
      o.payment_method === "card" ? "card" : o.payment_method === "bank" ? "bank" : "cod";

    payMixMap[method].orders += 1;
    payMixMap[method].netTotal += netOrder;

    if (method === "card") {
      cardCollected += netOrder;
      const fee = o.status === "refunded" ? 0 : netOrder * (financeSettings.card_fee_pct / 100);
      payMixMap.card.collectedUpfront += netOrder;
      payMixMap.card.estGatewayFee += fee;
    } else if (method === "bank") {
      if (["confirmed", "shipped", "delivered", "partially_refunded"].includes(o.status)) {
        bankVerifiedCollected += netOrder;
        payMixMap.bank.collectedUpfront += netOrder;
      } else if (o.status === "awaiting_bank_slip" || o.status === "pending") {
        bankPendingVerification += netOrder;
      }
    } else {
      const dep = Math.min(netOrder, num(o.advance_deposit));
      const balanceDue = o.status === "delivered" ? 0 : getCodBalanceDue(o);
      const collected = o.status === "delivered" ? netOrder : dep;
      codAdvanceDeposits += dep;
      codCourierDue += balanceDue;
      payMixMap.cod.collectedUpfront += collected;
      payMixMap.cod.courierDue += balanceDue;

      const needsDep =
        !["cancelled", "refunded", "shipped", "delivered", "processing_failed"].includes(o.status) &&
        requiresCodDeposit(o.payment_method, num(o.total)) &&
        num(o.advance_deposit) < COD_MIN_DEPOSIT;

      if (dep > 0 || needsDep) {
        advanceLedger.push({
          orderId: o.id,
          orderNumber: o.order_number,
          createdAt: o.created_at,
          customerName: o.customer_name,
          phone: o.phone,
          district: o.district,
          paymentMethod: o.payment_method,
          status: o.status,
          total: num(o.total),
          advanceDeposit: dep,
          balanceDue: getCodBalanceDue(o),
          slipReference: o.bank_slip_reference ?? null,
          needsDeposit: needsDep,
        });
      }
    }
  }

  const totalRealizableCash =
    cardCollected + bankVerifiedCollected + bankPendingVerification + codAdvanceDeposits + codCourierDue;
  const upfrontRealized = cardCollected + bankVerifiedCollected + codAdvanceDeposits;
  const upfrontRealizedCashPct = totalRealizableCash > 0 ? (upfrontRealized / totalRealizableCash) * 100 : 0;

  const paymentMix: PaymentChannelRow[] = (
    [
      { method: "card" as const, label: "Online Card (Payments.lk)" },
      { method: "bank" as const, label: "Bank Transfer" },
      { method: "cod" as const, label: "Cash on Delivery (COD)" },
    ]
  ).map((ch) => {
    const row = payMixMap[ch.method];
    return {
      method: ch.method,
      label: ch.label,
      orders: row.orders,
      sharePct: cur.orderCount > 0 ? (row.orders / cur.orderCount) * 100 : 0,
      netTotal: row.netTotal,
      collectedUpfront: row.collectedUpfront,
      courierDue: row.courierDue,
      estGatewayFee: row.estGatewayFee,
    };
  });

  // Operating expenses by category
  const expCatTotals = new Map<ExpenseCategory, number>();
  for (const exp of currentExpenses) {
    expCatTotals.set(exp.category, (expCatTotals.get(exp.category) ?? 0) + num(exp.amount));
  }
  const expensesByCategory = EXPENSE_CATEGORIES.map((c) => ({
    category: c.value,
    label: c.label,
    amount: expCatTotals.get(c.value) ?? 0,
  })).filter((x) => x.amount > 0);

  return {
    range,
    scope,
    kpis: {
      netRevenue: Math.round(cur.netRevenue),
      netRevenueDeltaPct: pctDelta(cur.netRevenue, prev.netRevenue),
      grossProductSales: Math.round(cur.grossProductSales),
      grossProfit: Math.round(cur.grossProfit),
      grossProfitDeltaPct: pctDelta(cur.grossProfit, prev.grossProfit),
      grossMarginPct: cur.grossMarginPct !== null ? Number(cur.grossMarginPct.toFixed(1)) : null,
      costCoveragePct: Number(cur.costCoveragePct.toFixed(1)),
      costedProductRevenue: Math.round(cur.costedGrossSales),
      uncostedProductRevenue: Math.round(cur.uncostedGrossSales),
      estNetProfit: Math.round(cur.estNetProfit),
      estNetProfitDeltaPct: pctDelta(cur.estNetProfit, prev.estNetProfit),
      netMarginPct: cur.netMarginPct !== null ? Number(cur.netMarginPct.toFixed(1)) : null,
      cogs: Math.round(cur.cogs),
      cogsDeltaPct: pctDelta(cur.cogs, prev.cogs),
      combinedVariableCosts: Math.round(cur.gatewayFees + cur.estCourierCost + cur.packagingCost),
      aov: Math.round(cur.aov),
      aovDeltaPct: pctDelta(cur.aov, prev.aov),
      totalDiscounts: Math.round(cur.promoDiscounts),
      orderCount: cur.orderCount,
      orderCountDeltaPct: pctDelta(cur.orderCount, prev.orderCount),
      pendingCount,
      cancelledCount,
      refundAmount: Math.round(cur.refunds),
    },
    uncostedItems,
    timeline,
    pnl: {
      grossProductSales: Math.round(cur.grossProductSales),
      promoDiscounts: Math.round(cur.promoDiscounts),
      refunds: Math.round(cur.refunds),
      productRefunds: Math.round(cur.productRefunds),
      deliveryRefunds: Math.round(cur.deliveryRefunds),
      netProductSales: Math.round(cur.netProductSales),
      costedProductSales: Math.round(cur.costedNetSales),
      uncostedProductSales: Math.round(cur.uncostedProductSales),
      deliveryBilled: Math.round(cur.deliveryBilled),
      netRevenue: Math.round(cur.netRevenue),
      cogs: Math.round(cur.cogs),
      grossProfit: Math.round(cur.grossProfit),
      estCourierCost: Math.round(cur.estCourierCost),
      deliveryNet: Math.round(cur.deliveryNet),
      gatewayFees: Math.round(cur.gatewayFees),
      packagingCost: Math.round(cur.packagingCost),
      operatingExpenses: Math.round(cur.operatingExpenses),
      estNetProfit: Math.round(cur.estNetProfit),
      freeDeliveryThresholdOrders: cur.freeDeliveryThresholdOrders,
      freeDeliveryThresholdWaived: Math.round(cur.freeDeliveryThresholdWaived),
      freeDeliveryCouponOrders: cur.freeDeliveryCouponOrders,
      freeDeliveryCouponWaived: Math.round(cur.freeDeliveryCouponWaived),
    },
    statusFunnel: {
      rows: statusFunnelRows,
      totalPlaced,
      cancellationRatePct: Number(cancellationRatePct.toFixed(1)),
      refundRatePct: Number(refundRatePct.toFixed(1)),
    },
    checkoutHolds: {
      cardInitiated,
      cardPaid,
      cardAbandonedHolds,
      cardConversionPct: cardConversionPct !== null ? Number(cardConversionPct.toFixed(1)) : null,
      bankInitiated,
      bankProofSubmitted,
      bankProofConversionPct: bankProofConversionPct !== null ? Number(bankProofConversionPct.toFixed(1)) : null,
      avgBankVerificationMinutes:
        avgBankVerificationMinutes !== null ? Math.round(avgBankVerificationMinutes) : null,
      processingFailedCount,
    },
    inventory: {
      stockValueAtCost: Math.round(stockValueAtCost),
      stockValueAtRetail: Math.round(stockValueAtRetail),
      potentialGrossProfit: Math.round(potentialGrossProfit),
      projectedMarginPct: projectedMarginPct !== null ? Number(projectedMarginPct.toFixed(1)) : null,
      totalUnitsOnHand,
      costedSkuCount,
      totalSkuCount,
      skuCostCoveragePct: Number(skuCostCoveragePct.toFixed(1)),
    },
    stitchingMix,
    sizeDemand,
    brokenSizeProducts,
    deadStock,
    topProducts,
    groupPerformance: {
      categories: finalizeGroup(catAcc),
      fabrics: finalizeGroup(fabAcc),
      subcategories: finalizeGroup(subAcc),
      colourGroups: finalizeGroup(grpAcc),
    },
    markdownPerformance: {
      fullPriceUnits,
      fullPriceRevenue: Math.round(fullPriceRevenue),
      fullPriceMarginPct:
        fullPriceCostedUnits > 0 && fullPriceCostedRev > 0
          ? Number((((fullPriceCostedRev - fullPriceCogs) / fullPriceCostedRev) * 100).toFixed(1))
          : null,
      markdownUnits,
      markdownRevenue: Math.round(markdownRevenue),
      markdownMarginPct:
        markdownCostedUnits > 0 && markdownCostedRev > 0
          ? Number((((markdownCostedRev - markdownCogs) / markdownCostedRev) * 100).toFixed(1))
          : null,
    },
    lowStock,
    customers: {
      activeBuyers,
      newCustomers,
      returningCustomers,
      repeatBuyerRatePct: Number(repeatBuyerRatePct.toFixed(1)),
      returningRevenueSharePct: Number(returningRevenueSharePct.toFixed(1)),
      topCustomers,
    },
    geography: {
      districts,
      topCities,
    },
    coupons: {
      promoCodeDiscounts: Math.round(cur.promoDiscounts),
      freeDeliveryWaived: Math.round(cur.freeDeliveryCouponWaived + cur.freeDeliveryThresholdWaived),
      saleMarkdownSavings: Math.round(saleMarkdownSavings),
      discountPctOfGrossSales:
        cur.grossProductSales > 0 ? Number(((cur.promoDiscounts / cur.grossProductSales) * 100).toFixed(1)) : 0,
      rows: couponRows,
    },
    codCompliance: {
      aboveThresholdCount: codAbove.length,
      aboveThresholdConfirmedPlus: codAbove.filter((o) => CONFIRMED_PLUS_STATUSES.has(o.status)).length,
      aboveThresholdCancelled: codAboveCancelled,
      aboveThresholdCancelRatePct:
        codAbove.length > 0 ? Number(((codAboveCancelled / codAbove.length) * 100).toFixed(1)) : 0,
      aboveThresholdDepositsCollected: Math.round(
        codAbove.reduce((s, o) => s + num(o.advance_deposit), 0),
      ),
      belowOrEqualCount: codBelow.length,
      belowOrEqualConfirmedPlus: codBelow.filter((o) => CONFIRMED_PLUS_STATUSES.has(o.status)).length,
      belowOrEqualCancelled: codBelowCancelled,
      belowOrEqualCancelRatePct:
        codBelow.length > 0 ? Number(((codBelowCancelled / codBelow.length) * 100).toFixed(1)) : 0,
    },
    cashFlow: {
      cardCollected: Math.round(cardCollected),
      bankVerifiedCollected: Math.round(bankVerifiedCollected),
      bankPendingVerification: Math.round(bankPendingVerification),
      codAdvanceDeposits: Math.round(codAdvanceDeposits),
      codCourierDue: Math.round(codCourierDue),
      totalRealizableCash: Math.round(totalRealizableCash),
      upfrontRealizedCashPct: Number(upfrontRealizedCashPct.toFixed(1)),
      advanceLedger,
      paymentMix,
    },
    expensesByCategory,
  };
}

export function buildInsightsBreakdownCsv(report: InsightsReport): string {
  const headers = [
    "Period",
    "Orders",
    "Card (Payments.lk)",
    "Bank Transfer",
    "Advance Deposits",
    "COD Balance Due",
    "Discounts",
    "Refunds",
    "Delivery Billed",
    "Net Revenue",
    "COGS",
    "Gross Profit",
    "Operating Expenses",
    "Est. Net Profit",
    "AOV",
  ];
  const rows = report.timeline.map((b) =>
    [
      b.label,
      b.orders,
      b.cardCollected,
      b.bankCollected,
      b.advanceDeposits,
      b.codBalanceDue,
      b.discounts,
      b.refunds,
      b.deliveryBilled,
      b.netRevenue,
      b.cogs,
      b.grossProfit,
      b.operatingExpenses,
      b.estNetProfit,
      b.aov,
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(","),
  );
  return `\uFEFF${[headers.join(","), ...rows].join("\n")}`;
}
