import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_FINANCE_SETTINGS,
  buildInsightsBreakdownCsv,
  computeInsightsReport,
  resolveDateRange,
  resolveItemUnitCost,
  stepDateRange,
  type RawOrder,
  type RawProduct,
} from "@/lib/insights.utils";

describe("cost resolution precedence", () => {
  it("resolves snapshot > variant override > product stitching cost > missing", () => {
    assert.deepEqual(
      resolveItemUnitCost({
        stitching: "stitched",
        snapshotUnitCost: 8200,
        variantCostOverride: 8500,
        productCostStitched: 9000,
        productCostUnstitched: 6000,
      }),
      { unitCost: 8200, source: "snapshot" },
    );

    assert.deepEqual(
      resolveItemUnitCost({
        stitching: "stitched",
        snapshotUnitCost: null,
        variantCostOverride: 8500,
        productCostStitched: 9000,
        productCostUnstitched: 6000,
      }),
      { unitCost: 8500, source: "variant_override" },
    );

    assert.deepEqual(
      resolveItemUnitCost({
        stitching: "stitched",
        snapshotUnitCost: null,
        variantCostOverride: null,
        productCostStitched: 9000,
        productCostUnstitched: 6000,
      }),
      { unitCost: 9000, source: "product_stitched" },
    );

    assert.deepEqual(
      resolveItemUnitCost({
        stitching: "unstitched",
        snapshotUnitCost: null,
        variantCostOverride: null,
        productCostStitched: 9000,
        productCostUnstitched: 6000,
      }),
      { unitCost: 6000, source: "product_unstitched" },
    );

    assert.deepEqual(
      resolveItemUnitCost({
        stitching: "unstitched",
        snapshotUnitCost: null,
        variantCostOverride: null,
        productCostStitched: 9000,
        productCostUnstitched: null,
      }),
      { unitCost: null, source: "missing" },
    );
  });
});

describe("date range resolution & stepping (Asia/Colombo)", () => {
  it("resolves month range and equal-length previous month", () => {
    const r = resolveDateRange("month", "2026-12-10");
    assert.equal(r.startDate, "2026-12-01");
    assert.equal(r.endDate, "2026-12-31");
    assert.equal(r.prevStartDate, "2026-11-01");
    assert.equal(r.prevEndDate, "2026-11-30");
    assert.equal(r.granularity, "day");
    // 2026-12-01 00:00:00 +05:30 = 2026-11-30T18:30:00.000Z
    assert.equal(r.startIso, "2026-11-30T18:30:00.000Z");
  });

  it("steps day, week, and month cleanly", () => {
    assert.equal(stepDateRange("day", "2026-12-01", -1).anchorDate, "2026-11-30");
    assert.equal(stepDateRange("week", "2026-12-10", 1).anchorDate, "2026-12-17");
    assert.equal(stepDateRange("month", "2026-03-31", -1).anchorDate, "2026-02-28");
  });
});

describe("computeInsightsReport financial & apparel metrics", () => {
  const products: RawProduct[] = [
    {
      id: "prod-1",
      slug: "lilac-lawn",
      name: "Lilac lawn",
      categories: ["lawns"],
      subcategory: "Semi Rich",
      colour: "Lilac",
      fabric: "Lawn",
      price_unstitched: 10000,
      price_stitched: 14000,
      cost_unstitched: 6000,
      cost_stitched: 8500,
      stock: 4,
      is_active: true,
      product_variants: [
        { id: "v-u", stitching: "unstitched", size: "-", stock: 2 },
        { id: "v-m", stitching: "stitched", size: "M", stock: 0 },
        { id: "v-l", stitching: "stitched", size: "L", stock: 0 },
        { id: "v-xl", stitching: "stitched", size: "XL", stock: 2 },
      ],
    },
    {
      id: "prod-2",
      slug: "uncosted-denim",
      name: "Classic jeans",
      categories: ["western"],
      subcategory: "Denim",
      colour: "Blue",
      fabric: "Denim",
      price_stitched: 8000,
      cost_stitched: null,
      stock: 3,
      is_active: true,
      product_variants: [
        { id: "v-28", stitching: "stitched", size: "28", stock: 3 },
      ],
    },
  ];

  const orders: RawOrder[] = [
    {
      id: "ord-1",
      order_number: "ALM-10001",
      customer_name: "Amina",
      phone: "0771112233",
      email: "amina@example.com",
      city: "Colombo",
      district: "Colombo",
      subtotal: 14000,
      delivery_fee: 550,
      discount_amount: 0,
      total: 14550,
      payment_method: "card",
      payment_id: "pay_1",
      status: "delivered",
      created_at: "2026-12-05T06:00:00.000Z", // 11:30 SL
      order_items: [
        {
          id: "oi-1",
          product_id: "prod-1",
          variant_id: "v-xl",
          product_slug: "lilac-lawn",
          product_name: "Lilac lawn — Stitched (Size XL)",
          stitching: "stitched",
          size: "XL",
          unit_price: 14000,
          quantity: 1,
        },
      ],
    },
    {
      id: "ord-2",
      order_number: "ALM-10002",
      customer_name: "Amina",
      phone: "+94 77 111 2233",
      email: "amina@example.com",
      city: "Colombo",
      district: "Colombo",
      subtotal: 8000,
      delivery_fee: 550,
      discount_amount: 0,
      total: 8550,
      payment_method: "cod",
      advance_deposit: 500,
      status: "confirmed",
      created_at: "2026-12-06T06:00:00.000Z",
      order_items: [
        {
          id: "oi-2",
          product_id: "prod-2",
          variant_id: "v-28",
          product_slug: "uncosted-denim",
          product_name: "Classic jeans — Stitched (Size 28)",
          stitching: "stitched",
          size: "28",
          unit_price: 8000,
          quantity: 1,
        },
      ],
    },
    {
      id: "ord-prev",
      order_number: "ALM-10000",
      customer_name: "Amina",
      phone: "0771112233",
      email: "amina@example.com",
      city: "Colombo",
      district: "Colombo",
      subtotal: 10000,
      delivery_fee: 550,
      discount_amount: 0,
      total: 10550,
      payment_method: "cod",
      status: "delivered",
      created_at: "2026-11-10T06:00:00.000Z",
      order_items: [
        {
          id: "oi-0",
          product_id: "prod-1",
          variant_id: "v-u",
          product_slug: "lilac-lawn",
          product_name: "Lilac lawn — Unstitched",
          stitching: "unstitched",
          size: null,
          unit_price: 10000,
          quantity: 1,
        },
      ],
    },
    {
      id: "ord-hold",
      order_number: "ALM-10003",
      customer_name: "Zara",
      phone: "0779998877",
      city: "Kandy",
      district: "Kandy",
      subtotal: 10000,
      delivery_fee: 550,
      discount_amount: 0,
      total: 10550,
      payment_method: "card",
      status: "payment_pending",
      created_at: "2026-12-07T06:00:00.000Z",
      order_items: [],
    },
  ];

  it("excludes uncosted revenue from gross margin %, deducts opex & fees, and detects broken sizes & returning buyers", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders,
      itemCostSnapshots: [{ order_item_id: "oi-1", unit_cost: 8000, cost_source: "manual" }],
      products,
      categories: [
        { slug: "lawns", name: "Lawns" },
        { slug: "western", name: "Western" },
      ],
      coupons: [],
      expenses: [
        {
          id: "exp-1",
          expense_date: "2026-12-05",
          category: "marketing",
          description: "Meta Ads",
          amount: 1000,
        },
      ],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: orders.map((o) => ({
        id: o.id,
        phone: o.phone,
        email: o.email,
        status: o.status,
        created_at: o.created_at,
      })),
      recent60dProductSlugs: new Set(["lilac-lawn", "uncosted-denim"]),
    });

    // Net revenue: ord-1 (14550) + ord-2 (8550) = 23100; payment_pending ord-hold excluded
    assert.equal(report.kpis.orderCount, 2);
    assert.equal(report.kpis.netRevenue, 23100);

    // Snapshot unit_cost 8000 overrides product cost_stitched 8500 on oi-1
    // Costed gross sales = 14000 / 22000 = 63.6%
    assert.equal(report.kpis.cogs, 8000);
    assert.equal(report.kpis.grossProfit, 6000);
    assert.equal(report.kpis.costCoveragePct, 63.6);
    // Margin is 6000 / 14000 = 42.9% (uncosted 8000 does NOT inflate margin!)
    assert.equal(report.kpis.grossMarginPct, 42.9);
    assert.equal(report.uncostedItems.length, 1);
    assert.equal(report.uncostedItems[0].slug, "uncosted-denim");

    // Broken size run detected for lilac-lawn (M and L are 0 while XL has 2)
    assert.equal(report.brokenSizeProducts.length, 1);
    assert.deepEqual(report.brokenSizeProducts[0].missingCoreSizes, ["M", "L"]);

    // Customer returning detection across +94 / 077 phone normalization
    assert.equal(report.customers.activeBuyers, 1);
    assert.equal(report.customers.returningCustomers, 1);
    assert.equal(report.customers.repeatBuyerRatePct, 100);

    // Checkout hold monitor detects payment_pending card order
    assert.equal(report.checkoutHolds.cardInitiated, 2);
    assert.equal(report.checkoutHolds.cardPaid, 1);
    assert.equal(report.checkoutHolds.cardAbandonedHolds, 1);

    // P&L waterfall math
    // deliveryBilled = 1100; estCourier = (450 + 0) + (450 + 50) = 950; deliveryNet = +150
    // gatewayFees = 14550 * 0.035 = 509.25; packaging = 75 * 2 = 150; opex = 1000
    // estNetProfit = 6000 + 1100 - 950 - 509.25 - 150 - 1000 = 4490.75 -> 4491
    assert.equal(report.pnl.deliveryNet, 150);
    assert.equal(report.pnl.estNetProfit, 4491);
    assert.equal(report.pnl.netProductSales, 22000);
    assert.equal(report.pnl.uncostedProductSales, 8000);
    assert.equal(report.pnl.costedProductSales, 14000);
    // Costed-basis netMarginPct: (6000 + 550 - 450 - 509.25 - 75 - 1000 * (14000/22000)) / 14550 = 33.5%
    assert.equal(report.kpis.netMarginPct, 33.5);

    // CSV breakdown includes BOM and period rows
    const csv = buildInsightsBreakdownCsv(report);
    assert.ok(csv.startsWith("\uFEFF"));
    assert.ok(csv.includes("5 Dec"));
  });

  it("does not reduce product gross margin for free_delivery coupons", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const orderWithFreeShip: RawOrder = {
      id: "ord-fs",
      order_number: "ALM-20001",
      customer_name: "Nadia",
      phone: "0772223344",
      city: "Colombo",
      district: "Colombo",
      subtotal: 10000,
      delivery_fee: 550,
      coupon_code: "FREESHIP",
      discount_amount: 550,
      total: 10000,
      payment_method: "cod",
      status: "delivered",
      created_at: "2026-12-08T06:00:00.000Z",
      order_items: [
        {
          id: "oi-fs",
          product_id: "prod-1",
          product_slug: "lilac-lawn",
          product_name: "Lilac lawn — Unstitched",
          stitching: "unstitched",
          unit_price: 10000,
          quantity: 1,
        },
      ],
    };

    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders: [orderWithFreeShip],
      itemCostSnapshots: [],
      products,
      categories: [{ slug: "lawns", name: "Lawns" }],
      coupons: [{ code: "FREESHIP", discount_type: "free_delivery" }],
      expenses: [],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: [],
      recent60dProductSlugs: new Set(["lilac-lawn"]),
    });

    assert.equal(report.kpis.grossProfit, 4000);
    assert.equal(report.kpis.grossMarginPct, 40.0);
    assert.equal(report.pnl.promoDiscounts, 0);
    assert.equal(report.pnl.deliveryBilled, 0);
    assert.equal(report.pnl.deliveryNet, -500);
    assert.equal(report.pnl.freeDeliveryCouponOrders, 1);
    assert.equal(report.pnl.freeDeliveryCouponWaived, 550);
    assert.equal(report.coupons.rows[0].postDiscountMarginPct, 40.0);
  });

  it("excludes delivery from fully refunded orders so KPIs and timeline agree with zero phantom profit", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const refundedOrder: RawOrder = {
      id: "ord-ref",
      order_number: "ALM-20002",
      customer_name: "Sara",
      phone: "0773334455",
      city: "Kandy",
      district: "Kandy",
      subtotal: 10000,
      delivery_fee: 550,
      discount_amount: 0,
      refund_amount: 10550,
      total: 10550,
      payment_method: "cod",
      status: "refunded",
      created_at: "2026-12-08T06:00:00.000Z",
      order_items: [
        {
          id: "oi-ref",
          product_id: "prod-1",
          product_slug: "lilac-lawn",
          product_name: "Lilac lawn — Unstitched",
          stitching: "unstitched",
          unit_price: 10000,
          quantity: 1,
        },
      ],
    };

    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders: [refundedOrder],
      itemCostSnapshots: [],
      products,
      categories: [{ slug: "lawns", name: "Lawns" }],
      coupons: [],
      expenses: [],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: [],
      recent60dProductSlugs: new Set(["lilac-lawn"]),
    });

    assert.equal(report.pnl.deliveryBilled, 0);
    assert.equal(report.pnl.estNetProfit, 0);
    assert.equal(report.timeline.reduce((s, b) => s + b.estNetProfit, 0), 0);
  });

  it("splits partial refunds exceeding product subtotal between productRefunds and deliveryRefunds", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const partialRefOrder: RawOrder = {
      id: "ord-pref",
      order_number: "ALM-20003",
      customer_name: "Hafsa",
      phone: "0774445566",
      city: "Galle",
      district: "Galle",
      subtotal: 10000,
      delivery_fee: 550,
      discount_amount: 0,
      refund_amount: 10200,
      total: 10550,
      payment_method: "cod",
      status: "partially_refunded",
      created_at: "2026-12-08T06:00:00.000Z",
      order_items: [
        {
          id: "oi-pref",
          product_id: "prod-1",
          product_slug: "lilac-lawn",
          product_name: "Lilac lawn — Unstitched",
          stitching: "unstitched",
          unit_price: 10000,
          quantity: 1,
        },
      ],
    };

    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders: [partialRefOrder],
      itemCostSnapshots: [],
      products,
      categories: [{ slug: "lawns", name: "Lawns" }],
      coupons: [],
      expenses: [],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: [],
      recent60dProductSlugs: new Set(["lilac-lawn"]),
    });

    assert.equal(report.pnl.productRefunds, 10000);
    assert.equal(report.pnl.deliveryRefunds, 200);
    assert.equal(report.pnl.deliveryBilled, 350);
    assert.equal(report.pnl.netProductSales + report.pnl.deliveryBilled, report.pnl.netRevenue);
  });

  it("returns null grossMarginPct and netMarginPct when cost coverage is 0%", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const uncostedOrder: RawOrder = {
      id: "ord-unc",
      order_number: "ALM-20004",
      customer_name: "Zara",
      phone: "0775556677",
      city: "Colombo",
      district: "Colombo",
      subtotal: 8000,
      delivery_fee: 550,
      discount_amount: 0,
      total: 8550,
      payment_method: "cod",
      status: "delivered",
      created_at: "2026-12-08T06:00:00.000Z",
      order_items: [
        {
          id: "oi-unc",
          product_id: "prod-2",
          product_slug: "uncosted-denim",
          product_name: "Classic jeans — Stitched (Size 28)",
          stitching: "stitched",
          size: "28",
          unit_price: 8000,
          quantity: 1,
        },
      ],
    };

    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders: [uncostedOrder],
      itemCostSnapshots: [],
      products,
      categories: [{ slug: "western", name: "Western" }],
      coupons: [],
      expenses: [],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: [],
      recent60dProductSlugs: new Set(["uncosted-denim"]),
    });

    assert.equal(report.kpis.grossMarginPct, null);
    assert.equal(report.kpis.netMarginPct, null);
  });

  it("keeps netMarginPct on costed basis when paired with a large uncosted card order", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const costedOrder: RawOrder = {
      id: "ord-c",
      order_number: "ALM-20005",
      customer_name: "Amina",
      phone: "0776667788",
      city: "Colombo",
      district: "Colombo",
      subtotal: 14000,
      delivery_fee: 550,
      discount_amount: 0,
      total: 14550,
      payment_method: "card",
      status: "delivered",
      created_at: "2026-12-08T06:00:00.000Z",
      order_items: [
        {
          id: "oi-c",
          product_id: "prod-1",
          product_slug: "lilac-lawn",
          product_name: "Lilac lawn — Stitched (Size XL)",
          stitching: "stitched",
          size: "XL",
          unit_price: 14000,
          quantity: 1,
        },
      ],
    };
    const bigUncostedCardOrder: RawOrder = {
      id: "ord-big-unc",
      order_number: "ALM-20006",
      customer_name: "Maya",
      phone: "0777778899",
      city: "Colombo",
      district: "Colombo",
      subtotal: 80000,
      delivery_fee: 0,
      discount_amount: 0,
      total: 80000,
      payment_method: "card",
      status: "delivered",
      created_at: "2026-12-09T06:00:00.000Z",
      order_items: [
        {
          id: "oi-big-unc",
          product_id: "prod-2",
          product_slug: "uncosted-denim",
          product_name: "Classic jeans — Stitched (Size 28)",
          stitching: "stitched",
          size: "28",
          unit_price: 8000,
          quantity: 10,
        },
      ],
    };

    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders: [costedOrder, bigUncostedCardOrder],
      itemCostSnapshots: [{ order_item_id: "oi-c", unit_cost: 8000, cost_source: "manual" }],
      products,
      categories: [
        { slug: "lawns", name: "Lawns" },
        { slug: "western", name: "Western" },
      ],
      coupons: [],
      expenses: [],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: [],
      recent60dProductSlugs: new Set(["lilac-lawn", "uncosted-denim"]),
    });

    // Costed order net profit: 6000 + 550 - 450 - 509.25 - 75 = 5515.75 / 14550 = 37.9%
    assert.equal(report.kpis.netMarginPct, 37.9);
  });

  it("treats 100%-discounted costed orders as losses rather than refunded or uncosted", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const freeVoucherOrder: RawOrder = {
      id: "ord-100off",
      order_number: "ALM-20007",
      customer_name: "Rizna",
      phone: "0778889900",
      city: "Colombo",
      district: "Colombo",
      subtotal: 10000,
      delivery_fee: 0,
      discount_amount: 10000,
      total: 0,
      payment_method: "cod",
      status: "delivered",
      created_at: "2026-12-08T06:00:00.000Z",
      order_items: [
        {
          id: "oi-100off",
          product_id: "prod-1",
          product_slug: "lilac-lawn",
          product_name: "Lilac lawn — Unstitched",
          stitching: "unstitched",
          unit_price: 10000,
          quantity: 1,
        },
      ],
    };

    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders: [freeVoucherOrder],
      itemCostSnapshots: [],
      products,
      categories: [{ slug: "lawns", name: "Lawns" }],
      coupons: [],
      expenses: [],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: [],
      recent60dProductSlugs: new Set(["lilac-lawn"]),
    });

    assert.equal(report.kpis.grossProfit, -6000);
    assert.equal(report.topProducts[0].grossProfit, -6000);
    assert.equal(report.topProducts[0].marginPct, null);
  });

  it("does not mix stitched price with unstitched cost in inventory valuation fallback without variants", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const noVariantProduct: RawProduct = {
      id: "prod-nv",
      slug: "no-variant-suit",
      name: "No Variant Suit",
      categories: ["lawns"],
      colour: "Ivory",
      fabric: "Lawn",
      price_unstitched: 9000,
      price_stitched: 13000,
      cost_unstitched: 5000,
      cost_stitched: null,
      stock: 5,
      is_active: true,
      product_variants: [],
    };

    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders: [],
      itemCostSnapshots: [],
      products: [noVariantProduct],
      categories: [{ slug: "lawns", name: "Lawns" }],
      coupons: [],
      expenses: [],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: [],
      recent60dProductSlugs: new Set(),
    });

    assert.equal(report.inventory.stockValueAtCost, 0);
    assert.equal(report.inventory.stockValueAtRetail, 65000);
    assert.equal(report.inventory.projectedMarginPct, null);
  });

  it("tracks 3XL stock in sizeDemand and flags broken size runs when only 3XL is in stock", () => {
    const range = resolveDateRange("month", "2026-12-10");
    const only3xlProduct: RawProduct = {
      id: "prod-3xl",
      slug: "sage-lawn-3xl",
      name: "Sage Lawn",
      categories: ["lawns"],
      colour: "Sage",
      fabric: "Lawn",
      price_stitched: 14000,
      cost_stitched: 8500,
      stock: 2,
      is_active: true,
      product_variants: [
        { id: "v-3xl-m", stitching: "stitched", size: "M", stock: 0 },
        { id: "v-3xl-l", stitching: "stitched", size: "L", stock: 0 },
        { id: "v-3xl-xl", stitching: "stitched", size: "XL", stock: 0 },
        { id: "v-3xl-xxl", stitching: "stitched", size: "XXL", stock: 0 },
        { id: "v-3xl-3xl", stitching: "stitched", size: "3XL", stock: 2 },
      ],
    };

    const report = computeInsightsReport({
      range,
      scope: "all_active",
      orders: [],
      itemCostSnapshots: [],
      products: [only3xlProduct],
      categories: [{ slug: "lawns", name: "Lawns" }],
      coupons: [],
      expenses: [],
      financeSettings: DEFAULT_FINANCE_SETTINGS,
      allCustomerOrders: [],
      recent60dProductSlugs: new Set(),
    });

    const threeXlRow = report.sizeDemand.find((r) => r.size === "3XL");
    assert.ok(threeXlRow, "Expected 3XL entry in sizeDemand");
    assert.equal(threeXlRow.stockOnHand, 2);

    assert.equal(report.brokenSizeProducts.length, 1);
    assert.equal(report.brokenSizeProducts[0].slug, "sage-lawn-3xl");
    assert.deepEqual(report.brokenSizeProducts[0].missingCoreSizes, ["M", "L"]);
    assert.deepEqual(report.brokenSizeProducts[0].inStockSizes, ["3XL (2)"]);
  });
});
