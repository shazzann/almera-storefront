"use client";

import { UNSTITCHED_STOCK, bulkPatch, bulkProblem } from "@/lib/bulk-edit";
import { categories as storeCategories, categoryGroups, DEFAULT_GALLERY, DEFAULT_HERO, DENIM_SIZES, SIZES, deliveryFee, type Product } from "@/lib/catalog";
import {
  DEFAULT_FINANCE_SETTINGS,
  computeInsightsReport,
  resolveDateRange,
  todayInColombo,
  type FinanceSettings,
  type OperatingExpense,
  type RawOrder,
} from "@/lib/insights.utils";
import { num, stockRows, type AdminData, type AdminSource, type Order, type OrderItem, type ProductRow } from "./lib";

/**
 * In-memory stand-in for the real data, for trying the console in development.
 * Nothing here touches the database, the shop's orders or customers' inboxes.
 */
const u = (id: string) => `https://images.unsplash.com/photo-${id}`;
const sample = (
  slug: string,
  name: string,
  categories: Product["categories"],
  subcategory: string | undefined,
  colour: string,
  fabric: string,
  price: Product["price"],
  img: string,
  stock: number,
  tags: Product["tags"],
  sizes?: readonly string[],
  wasPrice?: Product["wasPrice"],
) =>
  ({ slug, name, categories, subcategory, colour, fabric, price, wasPrice, images: [u(img)], pieces: ["Kurta", "Trouser", "Dupatta"], description: `${colour} ${fabric.toLowerCase()} with a soft, easy fall.`, stock, tags, sizes }) as Product;

const storeProducts: Product[] = [
  sample("lilac-chikan-lawn", "Lilac chikan lawn", ["lawns", "pakistani"], undefined, "Lilac", "Lawn", { unstitched: 11450, stitched: 14950 }, "1705920824583-0e783235394d", 3, ["new", "bestseller"]),
  sample("powder-blue-lawn", "Powder blue embroidered lawn", ["lawns", "signature-styles"], "Semi Rich", "Powder blue", "Lawn", { unstitched: 12950, stitched: 16450 }, "1733470381436-bb5a2a441708", 6, ["new"], undefined, { unstitched: 14500, stitched: 18000 }),
  sample("plum-jacquard-lawn", "Plum jacquard lawn", ["lawns", "lux"], "Semi Rich", "Plum", "Jacquard lawn", { unstitched: 13450, stitched: 16950 }, "1733731402869-57e0cce24aea", 0, []),
  sample("emerald-garden-lawn", "Emerald garden lawn", ["lawns", "casual"], undefined, "Emerald", "Lawn", { unstitched: 9850, stitched: 13350 }, "1597983073750-16f5ded1321f", 8, ["bestseller"]),
  sample("blush-two-piece", "Blush cotton two-piece", ["day-to-day", "casual"], "Cotton", "Blush", "Cotton", { stitched: 9850 }, "1733209484732-6b094322a89f", 7, ["new"]),
  sample("white-muslin-kurta", "White muslin kurta set", ["day-to-day"], "Muslin", "White", "Muslin", { stitched: 10450 }, "1733209590486-4ed0bfcbc52a", 2, []),
  sample("white-hakoba-kurta", "White hakoba kurta set", ["signature-styles"], "Hakoba", "White", "Hakoba cotton", { stitched: 12950 }, "1652953186915-420ae843d1a8", 5, ["bestseller"]),
  sample("jade-tiered-lehenga", "Jade tiered lehenga", ["occasion", "pakistani"], "Lehengas", "Jade", "Raw silk", { stitched: 68500 }, "1619715613791-89d35b51ff81", 2, ["new", "festive"]),
  sample("rose-zardozi-lehenga", "Rose zardozi bridal lehenga", ["occasion", "lux"], "Lehengas", "Rose", "Velvet", { stitched: 145000 }, "1746372283841-dbb3838f9935", 1, ["festive"]),
  sample("classic-straight-jeans", "Classic straight jeans", ["western"], "Denim", "Light wash", "Cotton denim", { stitched: 8950 }, "1598554747436-c9293d6a588f", 8, ["new"], DENIM_SIZES),
];

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const daysAgoYmd = (d: number) => {
  const dt = new Date(Date.now() - d * 86_400_000);
  return dt.toISOString().slice(0, 10);
};

const variantRows = (stock: number, sizes: readonly string[], unstitched: boolean, stitched: boolean, slug: string) => [
  ...(unstitched ? [{ id: `v-${slug}-u`, stitching: "unstitched", size: "-", stock: stitched ? Math.ceil(stock / 2) : stock }] : []),
  ...(stitched
    ? sizes.map((size, i) => ({
        id: `v-${slug}-s-${size}`,
        stitching: "stitched",
        size,
        stock: i === 2 ? Math.floor(stock / 2) : i === 3 ? Math.max(0, stock - Math.ceil(stock / 2) - Math.floor(stock / 2)) : 0,
      }))
    : []),
];

const products: ProductRow[] = storeProducts.map((p, i) => {
  const sizes = p.sizes ? [...p.sizes] : [...SIZES];
  // Leave the last product intentionally without a cost so Honest Cost Coverage alerts demonstrate cleanly
  const hasCost = i !== storeProducts.length - 1;
  const costUnstitched =
    hasCost && p.price.unstitched != null ? Math.round(p.price.unstitched * 0.58) : null;
  const costStitched =
    hasCost && p.price.stitched != null
      ? costUnstitched != null
        ? costUnstitched + 2200
        : Math.round(p.price.stitched * 0.62)
      : null;

  return {
    id: `p${i}`,
    slug: p.slug,
    name: p.name,
    categories: p.categories,
    subcategory: p.subcategory ?? null,
    colour: p.colour,
    fabric: p.fabric,
    price_unstitched: p.price.unstitched ?? null,
    price_stitched: p.price.stitched ?? null,
    was_price_unstitched: p.wasPrice?.unstitched ?? null,
    was_price_stitched: p.wasPrice?.stitched ?? null,
    cost_unstitched: costUnstitched,
    cost_stitched: costStitched,
    images: p.images,
    pieces: p.pieces,
    sizes,
    tags: p.tags,
    description: p.description,
    care: p.care ?? null,
    stock: p.stock,
    is_active: true,
    is_featured: i === 1,
    product_variants: variantRows(p.stock, sizes, p.price.unstitched != null, p.price.stitched != null, p.slug),
  };
});

// One item in many colours, to show how a collection looks.
const SAMPLE_COLOURS = ["Lilac", "Mint", "Peach", "Ivory", "Maroon", "Teal", "Mustard", "Navy", "Rose", "Olive", "Charcoal", "Sky Blue"];
products.push(
  ...SAMPLE_COLOURS.map((colour, i) => ({
    ...products[i % storeProducts.length],
    id: `c${i}`,
    slug: `sample-collection-${colour.toLowerCase().replace(" ", "-")}`,
    name: "Sample Collection",
    colour,
    colour_group: "sample-collection",
    is_active: i !== 3,
    is_featured: false,
    stock: i === 5 ? 0 : products[i % storeProducts.length].stock,
    product_variants: i === 5 ? [] : products[i % storeProducts.length].product_variants,
  })),
);

let itemSeq = 0;
const item = (
  slugIndex: number,
  qty = 1,
  size = "M",
  stitchingOverride?: "unstitched" | "stitched",
): OrderItem => {
  itemSeq += 1;
  const p = products[slugIndex % products.length];
  const stitching =
    stitchingOverride ?? (p.price_stitched != null ? "stitched" : "unstitched");
  const price =
    stitching === "unstitched"
      ? Number(p.price_unstitched ?? p.price_stitched)
      : Number(p.price_stitched ?? p.price_unstitched);
  return {
    id: `i-${itemSeq}-${p.slug}`,
    product_slug: p.slug,
    product_name: p.name,
    stitching,
    size: stitching === "unstitched" ? null : size,
    unit_price: price,
    quantity: qty,
    image_url: p.images[0],
  };
};

function order(
  n: number,
  status: string,
  h: number,
  name: string,
  phone: string,
  city: string,
  district: string,
  items: OrderItem[],
  extra: Partial<Order> = {},
): Order {
  const subtotal = items.reduce((sum, it) => sum + Number(it.unit_price) * Number(it.quantity), 0);
  const delivery = subtotal >= 25000 ? 0 : deliveryFee(items.reduce((acc, it) => acc + Number(it.quantity), 0));
  const discount = Number(extra.discount_amount ?? 0);
  return {
    id: `o${n}`,
    order_number: `ALM-${10240 + n}`,
    customer_name: name,
    phone,
    email: `${name.split(" ")[0].toLowerCase()}@example.com`,
    address: `${10 + n} Station Road`,
    city,
    district,
    payment_method: "cod",
    status,
    subtotal,
    delivery_fee: delivery,
    discount_amount: discount,
    total: Math.max(0, subtotal + delivery - discount),
    created_at: hoursAgo(h),
    order_items: items,
    ...extra,
  };
}

const orders: Order[] = [
  order(22, "pending", 0.4, "Shifana Rizvi", "077 123 4501", "Kandy", "Kandy", [item(0, 1, "M"), item(9, 1, "28")]),
  order(21, "pending", 2, "Rizna Farook", "071 555 0102", "Dehiwala", "Colombo", [item(4, 1, "L")], { notes: "Please deliver after 4 pm." }),
  order(20, "awaiting_bank_slip", 5, "Aathika Nazeer", "076 222 8103", "Batticaloa", "Batticaloa", [item(6, 1, "XL")], { payment_method: "bank", payment_proof_path: "proofs/sample.webp" }),
  order(19, "confirmed", 18, "Hafsa Ibrahim", "075 310 2204", "Galle", "Galle", [item(1, 2, "M")], { advance_deposit: 1000, bank_slip_reference: "HNB-849201", coupon_code: "EID20", discount_amount: 5000 }),
  order(18, "confirmed", 28, "Nimra Hassan", "078 410 7705", "Negombo", "Gampaha", [item(0, 1, "-", "unstitched")], { payment_method: "card", payment_id: "pay_10258" } as Partial<Order>),
  order(17, "shipped", 50, "Sara Mohamed", "077 900 1206", "Matara", "Matara", [item(3, 1, "L"), item(4, 1, "M")], { advance_deposit: 1000 }),
  order(16, "delivered", 74, "Zahra Ali", "072 118 3307", "Jaffna", "Jaffna", [item(1, 1, "XL")], { payment_method: "card", payment_id: "pay_10256" } as Partial<Order>),
  order(15, "delivered", 100, "Maryam Khan", "070 662 5508", "Kalmunai", "Ampara", [item(7, 1, "M")], { payment_method: "bank", payment_proof_path: "proofs/m.webp", payment_proof_confirmed_at: hoursAgo(98) }),
  order(14, "delivered", 120, "Shifana Rizvi", "077 123 4501", "Kandy", "Kandy", [item(3, 1, "-", "unstitched")], { advance_deposit: 1000 }),
  order(13, "cancelled", 130, "Fathima Nihla", "077 441 0009", "Kurunegala", "Kurunegala", [item(4, 1, "M")]),
  order(12, "cancelled", 140, "Dilani Perera", "077 331 9910", "Nugegoda", "Colombo", [item(0, 1, "M")], { payment_method: "card" }),
  order(11, "delivered", 180, "Amina Careem", "077 889 4411", "Mount Lavinia", "Colombo", [item(6, 1, "L")], { payment_method: "card", payment_id: "pay_10251", coupon_code: "FREESHIP", delivery_fee: 0 } as Partial<Order>),
  order(10, "partially_refunded", 220, "Nadia Fareed", "076 700 2233", "Kandy", "Kandy", [item(0, 1, "L"), item(5, 1, "M")], { refund_amount: 3500, refund_reason: "Tailoring adjustment", advance_deposit: 1000 }),
  order(9, "delivered", 290, "Hafsa Ibrahim", "075 310 2204", "Galle", "Galle", [item(3, 2, "M")], { advance_deposit: 1000 }),
  order(8, "delivered", 360, "Zainab Cassim", "077 412 8899", "Colombo 05", "Colombo", [item(8, 1, "L")], { payment_method: "card", payment_id: "pay_10248" } as Partial<Order>),
  order(7, "delivered", 460, "Maryam Khan", "070 662 5508", "Kalmunai", "Ampara", [item(1, 1, "-", "unstitched")], { payment_method: "bank", payment_proof_path: "proofs/m2.webp", payment_proof_confirmed_at: hoursAgo(456) }),
  order(6, "processing_failed", 510, "Tharini Silva", "071 223 4455", "Moratuwa", "Colombo", [item(2, 1, "M")], { payment_method: "card", payment_id: "pay_10246" } as Partial<Order>),
  order(5, "delivered", 620, "Rizna Farook", "071 555 0102", "Dehiwala", "Colombo", [item(0, 1, "M")], { coupon_code: "EID20", discount_amount: 2990 }),
  order(4, "delivered", 820, "Zainab Cassim", "077 412 8899", "Colombo 05", "Colombo", [item(4, 2, "L")]),
  order(3, "delivered", 980, "Amina Careem", "077 889 4411", "Mount Lavinia", "Colombo", [item(6, 1, "XL")], { payment_method: "card", payment_id: "pay_10243" } as Partial<Order>),
];

let financeSettings: FinanceSettings = { ...DEFAULT_FINANCE_SETTINGS };

let expenses: OperatingExpense[] = [
  { id: "exp-1", expense_date: daysAgoYmd(2), category: "marketing", description: "Instagram Eid & Lawn Carousel Ads", amount: 18500 },
  { id: "exp-2", expense_date: daysAgoYmd(5), category: "packaging", description: "Branded tissue paper & linen pouches (200 pcs)", amount: 9400 },
  { id: "exp-3", expense_date: daysAgoYmd(9), category: "tailoring_overhead", description: "Master tailor rush batch stitching", amount: 14000 },
  { id: "exp-4", expense_date: daysAgoYmd(36), category: "marketing", description: "Meta Retargeting Campaign", amount: 15000 },
];

const data: AdminData = {
  hero: DEFAULT_HERO,
  gallery: DEFAULT_GALLERY,
  products,
  orders,
  categories: storeCategories.map((c, i) => ({
    id: `c${i}`,
    slug: c.slug,
    name: c.name,
    nav_group: (categoryGroups.find((g) => g.slugs.includes(c.slug))?.title ?? "Everyday") as "Everyday" | "Special" | "More",
    subcategories: c.subcategories ?? [],
    description: c.blurb,
    image_url: c.image,
    sort_order: i + 1,
    is_active: true,
  })),
  coupons: [
    { id: "k1", code: "EID20", discount_type: "percentage", discount_value: 20, min_order_value: 10000, max_discount_amount: 5000, max_uses: 100, used_count: 34, is_active: true, is_public: true, expires_at: hoursAgo(-24 * 12) },
    { id: "k2", code: "FREESHIP", discount_type: "free_delivery", discount_value: 0, min_order_value: 15000, used_count: 12, is_active: true, is_public: true },
    { id: "k3", code: "SARA1000", discount_type: "fixed", discount_value: 1000, min_order_value: 0, used_count: 7, is_active: false, is_public: false },
  ],
  auditLogs: [
    { id: "a1", action: "update_order_status", entity_type: "order", details: { order_number: "ALM-10259", from: "pending", to: "confirmed" }, created_at: hoursAgo(1) },
    { id: "a2", action: "record_bank_slip", entity_type: "order", details: { order_number: "ALM-10259", depositAmount: 1000 }, created_at: hoursAgo(1.1) },
    { id: "a3", action: "upsert_product", entity_type: "product", details: { slug: "lilac-chikan-lawn" }, created_at: hoursAgo(6) },
  ],
  financeSettings,
};

const pause = () => new Promise((r) => setTimeout(r, 250));
const clone = () => structuredClone({ ...data, financeSettings });

export const previewSource: AdminSource = {
  async open() {
    await pause();
    return { ok: true, email: "preview@almera.lk", role: "admin", data: clone() };
  },
  async load() {
    await pause();
    return clone();
  },
  async saveProduct({ colour_of, ...p }) {
    await pause();
    const source = data.products.find((x) => x.slug === colour_of);
    if (source) source.colour_group ??= `group-${source.slug}`;
    const row: ProductRow = {
      ...p,
      id: p.id ?? `p${Date.now()}`,
      colour_group: source?.colour_group ?? data.products.find((x) => x.slug === p.slug)?.colour_group,
      product_variants: [
        ...(p.unstitched_stock != null
          ? [{ stitching: "unstitched", size: "-", stock: p.unstitched_stock, cost_override: p.variant_cost_overrides?.["unstitched:-"] ?? null }]
          : []),
        ...Object.entries(p.size_stocks ?? {}).map(([size, stock]) => ({
          stitching: "stitched",
          size,
          stock,
          cost_override: p.variant_cost_overrides?.[`stitched:${size}`] ?? null,
        })),
      ],
    };
    const i = data.products.findIndex((x) => x.slug === p.slug);
    if (i >= 0) data.products[i] = row;
    else data.products.unshift(row);
  },
  async bulkUpdateProducts(ids, changes) {
    await pause();
    const chosen = data.products.filter((p) => p.id && ids.includes(p.id));
    const problem = chosen.map((p) => bulkProblem(p, changes)).find(Boolean);
    if (problem) throw new Error(problem.message);
    data.products = data.products.map((p) => {
      if (!chosen.includes(p)) return p;
      const rows = stockRows(p);
      const override = (stitching: string, size: string) => p.product_variants?.find((v) => v.stitching === stitching && v.size === size)?.cost_override ?? null;
      const variants = [
        ...(rows.unstitched != null
          ? [{ stitching: "unstitched", size: "-", stock: changes.stock?.[UNSTITCHED_STOCK] ?? rows.unstitched, cost_override: override("unstitched", "-") }]
          : []),
        ...rows.stitched.map((s) => ({ stitching: "stitched", size: s.size, stock: changes.stock?.[s.size] ?? s.qty, cost_override: override("stitched", s.size) })),
      ];
      return {
        ...p,
        ...(bulkPatch(p, changes) as Partial<ProductRow>),
        ...(changes.cost_unstitched !== undefined && p.price_unstitched != null ? { cost_unstitched: changes.cost_unstitched } : {}),
        ...(changes.cost_stitched !== undefined && p.price_stitched != null ? { cost_stitched: changes.cost_stitched } : {}),
        product_variants: variants,
        stock: variants.reduce((sum, v) => sum + num(v.stock), 0),
      };
    });
  },
  async setOrderStatus(id, next) {
    await pause();
    const o = data.orders.find((x) => x.id === id);
    if (o) o.status = next;
  },
  async recordDeposit({ orderId, depositAmount, slipReference, depositNote, confirmOrder }) {
    await pause();
    const o = data.orders.find((x) => x.id === orderId);
    if (!o) return;
    o.advance_deposit = depositAmount;
    o.bank_slip_reference = slipReference || null;
    o.advance_deposit_note = depositNote || null;
    if (confirmOrder) o.status = "confirmed";
  },
  async refund({ orderId, refundAmount, reason }) {
    await pause();
    const o = data.orders.find((x) => x.id === orderId);
    if (!o) return;
    o.refund_amount = Number(o.refund_amount ?? 0) + refundAmount;
    o.refund_reason = reason;
    o.status = Number(o.refund_amount) >= Number(o.total) ? "refunded" : "partially_refunded";
  },
  async saveCoupon(c) {
    await pause();
    const i = data.coupons.findIndex((x) => x.code === c.code);
    if (i >= 0) data.coupons[i] = { ...data.coupons[i], ...c };
    else data.coupons.unshift({ ...c, id: `k${Date.now()}`, used_count: 0 });
  },
  async deleteProduct(id) {
    await pause();
    data.products = data.products.filter((p) => p.id !== id);
  },
  async deleteCoupon(id) {
    await pause();
    data.coupons = data.coupons.filter((c) => c.id !== id && c.code !== id);
  },
  async saveCategory(c) {
    await pause();
    const i = data.categories.findIndex((x) => x.slug === c.slug);
    if (i >= 0) data.categories[i] = c;
    else data.categories.push(c);
  },
  async reorderCategories(slugs) {
    await pause();
    data.categories = slugs.flatMap((slug, i) => {
      const c = data.categories.find((x) => x.slug === slug);
      return c ? [{ ...c, sort_order: i + 1 }] : [];
    });
  },
  async saveHero(hero) {
    await pause();
    data.hero = hero;
  },
  async saveGallery(gallery) {
    await pause();
    data.gallery = gallery;
  },
  async uploadImage(file) {
    await pause();
    return URL.createObjectURL(file);
  },
  async signOut() {},
  async loadInsights(params) {
    await pause();
    const anchor = params.anchorDate || todayInColombo();
    const range = resolveDateRange(params.preset, anchor, params.customStart, params.customEnd);
    const recent60d = new Set<string>();
    const cutoff = Date.now() - 60 * 86_400_000;
    for (const o of data.orders) {
      if (new Date(o.created_at).getTime() >= cutoff && o.status !== "cancelled") {
        for (const it of o.order_items ?? []) recent60d.add(it.product_slug);
      }
    }
    const report = computeInsightsReport({
      range,
      scope: params.scope,
      orders: data.orders as unknown as RawOrder[],
      itemCostSnapshots: [],
      products: data.products,
      categories: data.categories.map((c) => ({ slug: c.slug, name: c.name })),
      coupons: data.coupons.map((c) => ({ code: c.code, discount_type: c.discount_type })),
      expenses,
      financeSettings,
      allCustomerOrders: data.orders.map((o) => ({
        id: o.id,
        phone: o.phone,
        email: o.email,
        status: o.status,
        created_at: o.created_at,
      })),
      recent60dProductSlugs: recent60d,
    });
    return {
      report,
      financeSettings: structuredClone(financeSettings),
      expenses: expenses.filter((e) => e.expense_date >= range.startDate && e.expense_date <= range.endDate),
      migrationPending: false,
    };
  },
  async saveFinanceSettings(settings) {
    await pause();
    financeSettings = { ...settings, updated_at: new Date().toISOString() };
    data.financeSettings = financeSettings;
    return structuredClone(financeSettings);
  },
  async saveExpense(expense) {
    await pause();
    const saved: OperatingExpense = {
      id: expense.id || `exp-${Date.now()}`,
      expense_date: expense.expense_date,
      category: expense.category,
      description: expense.description,
      amount: expense.amount,
    };
    const idx = expenses.findIndex((e) => e.id === saved.id);
    if (idx >= 0) expenses[idx] = saved;
    else expenses.unshift(saved);
    return structuredClone(saved);
  },
  async deleteExpense(id) {
    await pause();
    expenses = expenses.filter((e) => e.id !== id);
  },
};
