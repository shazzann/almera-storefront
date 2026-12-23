"use client";

import Image from "@/components/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  getCheckoutCustomerDataAction,
  upsertCustomerAddressAction,
  type CustomerAddressRecord,
} from "@/actions/auth";
import {
  getPublicCouponsAction,
  placeOrderAction,
  placeOrderWithBankProofAction,
  submitBankPaymentProofAction,
} from "@/actions/orders";
import { DELIVERY, DISTRICTS, formatLKR, type DeliveryMethod } from "@/lib/catalog";
import { cart, linePrice, totals, useCart, type CartLine } from "@/lib/cart";
import {
  COD_DEPOSIT_BANK,
  COD_DEPOSIT_THRESHOLD,
  COD_MIN_DEPOSIT,
  requiresCodDeposit,
} from "@/lib/cod-deposit";
import type { PublicCouponSummary } from "@/lib/coupons.server";
import { CARD_PAYMENTS_ENABLED } from "@/lib/payment-options";
import { BankProofUploader } from "./bank-proof-uploader";
import { WardrobeMark } from "./brand";

type Payment = "cod" | "bank" | "card";
type Form = {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  district: string;
  note: string;
};
const EMPTY_FORM: Form = {
  name: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  district: "",
  note: "",
};

export type PlacedOrder = {
  number: string;
  name: string;
  phone: string;
  address: string;
  district: string;
  method: DeliveryMethod;
  payment: Payment;
  lines: CartLine[];
  subtotal?: number;
  delivery?: number;
  couponCode?: string | null;
  discountAmount?: number;
  total: number;
  paymentProofSubmitted?: boolean;
  soldOutFallback?: boolean;
};

const PHONE = /^(?:\+94|0)?7\d{8}$/;

function validate(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.name.trim().length < 2) e.name = "Enter your full name.";
  if (!PHONE.test(f.phone.replace(/[\s-]/g, "")))
    e.phone = "Enter a Sri Lankan mobile number, like 077 123 4567.";
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email))
    e.email = "Enter a valid email, or leave it blank.";
  if (f.address.trim().length < 5) e.address = "Enter your house number and street.";
  if (!f.city.trim()) e.city = "Enter your city or town.";
  if (!f.district) e.district = "Choose your district.";
  return e;
}

export function CheckoutForm() {
  const router = useRouter();
  const { lines, appliedCoupon, couponChecking, couponNotice, hydrated } = useCart();
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [method, setMethod] = useState<DeliveryMethod>("standard");
  const [payment, setPayment] = useState<Payment>(CARD_PAYMENTS_ENABLED ? "card" : "cod");
  const [placing, setPlacing] = useState(false);
  const [paymentCancelledNotice, setPaymentCancelledNotice] = useState(false);

  // Detect ?payment_cancelled=true from cancelUrl redirect
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("payment_cancelled") === "true") {
        setPaymentCancelledNotice(true);
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
  }, []);

  // Coupon state
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [publicCoupons, setPublicCoupons] = useState<PublicCouponSummary[]>([]);

  // Bank transfer proof & 1-hour hold state
  const [bankProofFile, setBankProofFile] = useState<File | null>(null);
  const [bankProofError, setBankProofError] = useState<string | null>(null);
  const [heldBankOrder, setHeldBankOrder] = useState<{
    orderId: string;
    orderNumber: string;
    holdExpiresAt: string;
    idempotencyKey?: string;
  } | null>(null);
  const [startingBankHold, setStartingBankHold] = useState(false);
  const bankProofSectionRef = useRef<HTMLDivElement>(null);
  const draftRestoredRef = useRef(false);

  // Idempotency key generated lazily on first submission attempt
  const idempotencyKeyRef = useRef<string | null>(null);

  // Restore draft form & active 1-hour bank hold (protects mobile browser tab eviction)
  useEffect(() => {
    try {
      const rawDraft = sessionStorage.getItem("almera.checkoutDraft");
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft) as { form?: Partial<Form>; payment?: Payment };
        if (parsed.form) {
          setForm((prev) => ({
            name: prev.name || parsed.form?.name || "",
            phone: prev.phone || parsed.form?.phone || "",
            email: prev.email || parsed.form?.email || "",
            address: prev.address || parsed.form?.address || "",
            city: prev.city || parsed.form?.city || "",
            district: prev.district || parsed.form?.district || "",
            note: prev.note || parsed.form?.note || "",
          }));
        }
        if (parsed.payment && ["cod", "bank", ...(CARD_PAYMENTS_ENABLED ? ["card"] : [])].includes(parsed.payment)) {
          setPayment(parsed.payment);
        }
      }
    } catch {}

    try {
      const rawHold = localStorage.getItem("almera.pendingBankOrder");
      if (rawHold) {
        const parsed = JSON.parse(rawHold) as {
          orderId?: string;
          orderNumber?: string;
          holdExpiresAt?: string;
          idempotencyKey?: string;
        };
        if (
          parsed.orderId &&
          parsed.orderNumber &&
          parsed.holdExpiresAt &&
          new Date(parsed.holdExpiresAt).getTime() > Date.now()
        ) {
          setHeldBankOrder({
            orderId: parsed.orderId,
            orderNumber: parsed.orderNumber,
            holdExpiresAt: parsed.holdExpiresAt,
            idempotencyKey: parsed.idempotencyKey,
          });
          if (parsed.idempotencyKey) {
            idempotencyKeyRef.current = parsed.idempotencyKey;
          }
        } else {
          localStorage.removeItem("almera.pendingBankOrder");
        }
      }
    } catch {}

    draftRestoredRef.current = true;
  }, []);

  useEffect(() => {
    if (!draftRestoredRef.current) return;
    try {
      sessionStorage.setItem("almera.checkoutDraft", JSON.stringify({ form, payment }));
    } catch {}
  }, [form, payment]);

  // Customer authentication & pre-fill state
  const [customerData, setCustomerData] = useState<{
    user: { id: string; email: string };
    profile: {
      full_name?: string;
      phone?: string;
      default_shipping_address?: string;
      default_shipping_city?: string;
      default_shipping_district?: string;
    };
    addresses: CustomerAddressRecord[];
  } | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveAddressToAccount, setSaveAddressToAccount] = useState(false);

  useEffect(() => {
    getCheckoutCustomerDataAction()
      .then((data) => {
        if (!data) return;
        setCustomerData(data);
        const def =
          data.addresses.find((a) => a.is_default) || data.addresses[0];
        if (def) {
          setSelectedAddressId(def.id);
          setForm((f) => ({
            ...f,
            name: f.name || def.recipient_name || data.profile?.full_name || "",
            phone: f.phone || def.phone || data.profile?.phone || "",
            email: f.email || data.user.email || "",
            address: f.address || def.address || "",
            city: f.city || def.city || "",
            district: f.district || def.district || "",
          }));
        } else {
          setForm((f) => ({
            ...f,
            name: f.name || data.profile?.full_name || "",
            phone: f.phone || data.profile?.phone || "",
            email: f.email || data.user.email || "",
            address: f.address || data.profile?.default_shipping_address || "",
            city: f.city || data.profile?.default_shipping_city || "",
            district: f.district || data.profile?.default_shipping_district || "",
          }));
        }
      })
      .catch(() => {});
  }, []);

  const t = totals(lines, method, appliedCoupon);
  const discountAmount = t.discountAmount;
  const finalTotal = t.total;

  useEffect(() => {
    if (!hydrated || lines.length === 0) return;
    getPublicCouponsAction()
      .then(setPublicCoupons)
      .catch(() => {});
  }, [hydrated, lines.length]);

  // Re-validate first_order_only coupons when the customer enters their phone or email
  useEffect(() => {
    if (!appliedCoupon?.firstOrderOnly) return;
    const cleanPhone = form.phone.replace(/[\s-]/g, "");
    const validPhone = PHONE.test(cleanPhone);
    const validEmail = form.email && /^\S+@\S+\.\S+$/.test(form.email);
    if (!validPhone && !validEmail) return;

    const timer = setTimeout(() => {
      cart
        .applyCoupon(appliedCoupon.code, {
          phone: validPhone ? form.phone.trim() : undefined,
          email: validEmail ? form.email.trim() : undefined,
        })
        .catch((err) => {
          cart.removeCoupon();
          setCouponError(
            err instanceof Error
              ? err.message
              : "This promo code is only valid for your first order.",
          );
        });
    }, 450);

    return () => clearTimeout(timer);
  }, [appliedCoupon?.code, appliedCoupon?.firstOrderOnly, form.phone, form.email]);

  const set =
    (k: keyof Form) =>
      (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        setForm((f) => ({ ...f, [k]: e.target.value }));
        if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
        if (serverError) setServerError(null);
      };

  async function applyCoupon(codeOverride?: string) {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!code) return;
    setCouponError(null);
    cart.clearCouponNotice();
    try {
      await cart.applyCoupon(code, {
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
      });
      setCouponInput("");
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : "Invalid promo code.");
    }
  }

  const cleanPhoneInput = form.phone.replace(/[\s-]/g, "");
  const normalizedPhoneRef = PHONE.test(cleanPhoneInput)
    ? (() => {
        const digits = cleanPhoneInput.replace(/^\+94/, "0");
        return digits.startsWith("0") ? digits : `0${digits}`;
      })()
    : null;

  function ensureIdempotencyKey() {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${String(Date.now()).padStart(12, "0").slice(-12)}`;
    }
    return idempotencyKeyRef.current;
  }

  function buildOrderPayload(paymentMethod: Payment, idempotencyKey: string) {
    return {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      address: form.address.trim(),
      city: form.city.trim(),
      district: form.district,
      note: form.note.trim() || null,
      payment_method: paymentMethod,
      coupon_code: appliedCoupon?.code ?? null,
      idempotency_key: idempotencyKey,
      items: lines.map((l) => ({
        slug: l.slug,
        stitching: l.stitching,
        size: l.size ?? null,
        quantity: l.qty,
      })),
    };
  }

  async function startBankHold(options: { silent?: boolean } = {}) {
    if (heldBankOrder || startingBankHold || lines.length === 0) return;
    const found = validate(form);
    if (Object.keys(found).length > 0) {
      if (!options.silent) {
        setErrors(found);
        const first = Object.keys(found)[0];
        document.getElementById(`f-${first}`)?.focus();
      }
      return;
    }

    setStartingBankHold(true);
    if (!options.silent) setServerError(null);
    try {
      const key = ensureIdempotencyKey();
      const result = await placeOrderAction(buildOrderPayload("bank", key));
      if (result.order_id && result.hold_expires_at) {
        const hold = {
          orderId: result.order_id,
          orderNumber: result.order_number,
          holdExpiresAt: result.hold_expires_at,
          idempotencyKey: key,
        };
        setHeldBankOrder(hold);
        try {
          localStorage.setItem("almera.pendingBankOrder", JSON.stringify(hold));
        } catch {}
      }
    } catch (err) {
      if (!options.silent) {
        setServerError(
          err instanceof Error ? err.message : "Could not reserve your items. Please try again.",
        );
      }
    } finally {
      setStartingBankHold(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    const found = validate(form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`f-${first}`)?.focus();
      return;
    }

    if (payment === "bank" && !bankProofFile) {
      setBankProofError("Please upload your payment proof (image or PDF under 1 MB) to confirm your order.");
      bankProofSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setPlacing(true);
    try {
      let placedOrder: PlacedOrder;
      let cardCheckoutUrl: string | undefined;

      if (payment === "bank" && bankProofFile) {
        if (heldBankOrder) {
          const fd = new FormData();
          fd.append("orderId", heldBankOrder.orderId);
          fd.append("orderNumber", heldBankOrder.orderNumber);
          fd.append("phone", form.phone.trim());
          fd.append("file", bankProofFile);
          const res = await submitBankPaymentProofAction(fd);
          if (!res.ok) {
            throw new Error(res.error);
          }
          placedOrder = {
            number: res.order_number,
            name: form.name.trim(),
            phone: form.phone.trim(),
            address: `${form.address.trim()}, ${form.city.trim()}`,
            district: form.district,
            method,
            payment: "bank",
            lines,
            subtotal: t.subtotal,
            delivery: t.delivery,
            couponCode: appliedCoupon?.code ?? null,
            discountAmount: t.discountAmount,
            total: finalTotal,
            paymentProofSubmitted: true,
            soldOutFallback: res.sold_out_fallback,
          };
        } else {
          const key = ensureIdempotencyKey();
          const fd = new FormData();
          fd.append("payload", JSON.stringify(buildOrderPayload("bank", key)));
          fd.append("file", bankProofFile);
          const result = await placeOrderWithBankProofAction(fd);
          placedOrder = {
            number: result.order_number,
            name: form.name.trim(),
            phone: form.phone.trim(),
            address: `${form.address.trim()}, ${form.city.trim()}`,
            district: form.district,
            method,
            payment: "bank",
            lines,
            subtotal: result.subtotal,
            delivery: result.delivery_fee,
            couponCode: result.coupon_code,
            discountAmount: result.discount_amount,
            total: result.total,
            paymentProofSubmitted: true,
            soldOutFallback: result.sold_out_fallback,
          };
        }
      } else {
        if (heldBankOrder && idempotencyKeyRef.current === heldBankOrder.idempotencyKey) {
          idempotencyKeyRef.current = null;
        }
        const key = ensureIdempotencyKey();
        const result = await placeOrderAction(buildOrderPayload(payment, key));
        cardCheckoutUrl = result.checkout_url;
        placedOrder = {
          number: result.order_number,
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: `${form.address.trim()}, ${form.city.trim()}`,
          district: form.district,
          method,
          payment,
          lines,
          subtotal: result.subtotal,
          delivery: result.delivery_fee,
          couponCode: result.coupon_code,
          discountAmount: result.discount_amount,
          total: result.total,
        };
      }

      if (customerData && saveAddressToAccount) {
        upsertCustomerAddressAction({
          recipientName: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          district: form.district,
          label: "Delivery",
          isDefault: customerData.addresses.length === 0,
        }).catch(() => {});
      }

      try {
        sessionStorage.setItem("almera.lastOrder", JSON.stringify(placedOrder));
        sessionStorage.removeItem("almera.checkoutDraft");
      } catch { }
      try {
        localStorage.removeItem("almera.pendingBankOrder");
      } catch { }

      // Section 5.1: Card payments keep the cart intact during hosted checkout redirect
      if (payment === "card" && cardCheckoutUrl) {
        window.location.href = cardCheckoutUrl;
        return;
      }

      // COD & Bank Transfer: clear cart immediately upon order placement
      cart.clear();
      setHeldBankOrder(null);
      setBankProofFile(null);
      setForm(EMPTY_FORM);
      router.push("/order-confirmed");
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Could not place your order. Please try again.",
      );
      setPlacing(false);
    }
  }

  if (hydrated && lines.length === 0 && !placing) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
        <WardrobeMark className="h-20 w-auto text-gold" />
        <h1 className="display mt-6 text-4xl">your bag is empty</h1>
        <p className="mt-3 text-ink/65">Add a piece or two, then come back here to check out.</p>
        <Link href="/shop" className="btn btn-primary mt-8">
          Shop new arrivals
        </Link>
      </div>
    );
  }

  const summary = (
    <div>
      <ul className="divide-y divide-line">
        {lines.map((l) => (
          <li key={l.key} className="flex items-center gap-4 py-4">
            <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-sage-soft">
              {l.image && <Image src={l.image} alt="" fill sizes="64px" className="object-cover" />}
              <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-ink text-[0.65rem] font-semibold text-ivory">
                {l.qty}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{l.name}</span>
              <span className="block text-xs text-ink/55 capitalize">
                {l.stitching}
                {l.size && ` · ${l.size}`}
              </span>
            </span>
            <span className="text-sm font-semibold tabular-nums">
              {formatLKR(linePrice(l) * l.qty)}
            </span>
          </li>
        ))}
      </ul>

      {/* Promo / Coupon Code */}
      <div className="mt-3 border-t border-line pt-4">
        {appliedCoupon ? (
          <div className="flex items-center justify-between rounded-xl bg-sage-soft/70 px-3.5 py-2.5 text-sm">
            <span>
              <strong className="font-semibold tracking-wider uppercase">
                {appliedCoupon.code}
              </strong>{" "}
              <span className="text-ink/70">({appliedCoupon.label})</span>
            </span>
            <button
              type="button"
              onClick={() => {
                cart.removeCoupon();
                setCouponInput("");
                setCouponError(null);
              }}
              className="text-xs underline underline-offset-4 hover:text-ink"
            >
              Remove
            </button>
          </div>
        ) : (
          <div>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => {
                  setCouponInput(e.target.value.toUpperCase());
                  if (couponError) setCouponError(null);
                }}
                placeholder="Promo code (e.g. ALMERA10)"
                aria-label="Promo code"
                className="field flex-1 py-2 text-sm uppercase"
              />
              <button
                type="button"
                onClick={() => applyCoupon()}
                disabled={couponChecking || !couponInput.trim()}
                className="btn btn-ghost shrink-0 px-4 py-2 text-sm"
              >
                {couponChecking ? "Checking…" : "Apply"}
              </button>
            </div>
            {publicCoupons.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {publicCoupons.map((pc) => (
                  <button
                    key={pc.code}
                    type="button"
                    disabled={couponChecking}
                    onClick={() => applyCoupon(pc.code)}
                    className="rounded-full border border-line bg-mist/60 px-2.5 py-1 text-xs font-medium text-ink/75 transition hover:border-ink hover:text-ink"
                  >
                    <span className="font-mono font-semibold">{pc.code}</span> ·{" "}
                    {pc.discount_type === "percentage"
                      ? `${pc.discount_value}% off`
                      : pc.discount_type === "free_delivery"
                        ? "Free delivery"
                        : `Rs. ${pc.discount_value.toLocaleString("en-LK")} off`}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {(couponError || couponNotice) && (
          <p className="mt-1.5 text-xs text-[#a5432f]" role="alert">
            {couponError ?? couponNotice}
          </p>
        )}
      </div>

      <dl className="mt-3 space-y-2 border-t border-line pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink/65">Subtotal</dt>
          <dd className="tabular-nums">{formatLKR(t.subtotal)}</dd>
        </div>
        {appliedCoupon && discountAmount > 0 && !t.isFreeDeliveryCoupon && (
          <div className="flex justify-between text-sage-deep">
            <dt>Discount ({appliedCoupon.code})</dt>
            <dd className="tabular-nums">−{formatLKR(discountAmount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-ink/65">Delivery</dt>
          <dd className="tabular-nums">
            {t.isFreeDeliveryCoupon && t.baseDelivery > 0 ? (
              <span>
                <s className="mr-1.5 text-ink/40">{formatLKR(t.baseDelivery)}</s>
                <span className="font-semibold text-sage-deep">Free</span>
              </span>
            ) : t.delivery === 0 ? (
              "Free"
            ) : (
              formatLKR(t.delivery)
            )}
          </dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatLKR(finalTotal)}</dd>
        </div>
        {requiresCodDeposit(payment, finalTotal) && (
          <div className="mt-2 space-y-1 rounded-xl bg-gold/15 p-3 text-xs">
            <div className="flex justify-between font-medium text-gold-deep">
              <span>Advance deposit due now (min.)</span>
              <span className="tabular-nums">{formatLKR(COD_MIN_DEPOSIT)}</span>
            </div>
            <div className="flex justify-between text-ink/75">
              <span>Remaining COD balance on delivery</span>
              <span className="font-semibold tabular-nums">
                {formatLKR(Math.max(0, finalTotal - COD_MIN_DEPOSIT))}
              </span>
            </div>
          </div>
        )}
      </dl>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[1fr_24rem] lg:gap-14 lg:px-6 lg:py-12">
      {/* Phones: collapsible summary at the top */}
      <details className="group border-b border-line bg-ivory lg:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 text-sm [&::-webkit-details-marker]:hidden">
          <span className="font-medium text-sage-deep">
            <span className="group-open:hidden">Show order summary</span>
            <span className="hidden group-open:inline">Hide order summary</span>
          </span>
          <span className="font-semibold tabular-nums">{formatLKR(finalTotal)}</span>
        </summary>
        <div className="px-4 pb-5">{summary}</div>
      </details>

      <form onSubmit={submit} noValidate className="space-y-10 px-4 py-8 sm:px-6 lg:px-0 lg:py-0">
        <h1 className="display text-5xl">checkout</h1>

        {paymentCancelledNotice && (
          <div
            role="status"
            className="flex items-start justify-between gap-3.5 rounded-2xl border border-gold/60 bg-ivory p-4 text-sm text-ink shadow-sm"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-gold/20 text-xs font-bold text-gold-deep">
                !
              </span>
              <div>
                <p className="font-semibold text-charcoal">Payment was cancelled</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink/75">
                  Your held items have been restored and your bag remains intact. You can retry paying with card or select Cash on Delivery.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPaymentCancelledNotice(false)}
              className="text-xs font-semibold text-ink/50 hover:text-ink"
              aria-label="Dismiss payment cancelled notification"
            >
              ✕
            </button>
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="rounded-2xl border border-[#a5432f]/30 bg-[#a5432f]/10 px-4 py-3.5 text-sm text-[#a5432f]"
          >
            {serverError}
          </div>
        )}

        {customerData ? (
          <div className="flex items-center justify-between rounded-2xl bg-sage-soft/60 px-4 py-3 text-xs text-charcoal">
            <div className="flex items-center gap-2.5">
              <span className="size-2 rounded-full bg-sage-deep" />
              <span>
                Signed in as <strong className="font-semibold">{customerData.user.email}</strong>
              </span>
            </div>
            <Link
              href="/account"
              className="text-xs font-medium text-sage-deep underline underline-offset-4 hover:text-ink"
            >
              Account
            </Link>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-2xl border border-line bg-ivory px-4 py-3 text-xs text-charcoal">
            <span>Already have an Almera account?</span>
            <Link
              href="/account/login?next=/checkout"
              className="font-semibold text-sage-deep underline underline-offset-4 hover:text-ink"
            >
              Sign in for faster checkout →
            </Link>
          </div>
        )}

        <Section title="Contact">
          <Field id="name" label="Full name" error={errors.name}>
            <input
              id="f-name"
              value={form.name}
              onChange={set("name")}
              autoComplete="name"
              className="field"
              aria-invalid={!!errors.name}
            />
          </Field>
          <Field
            id="phone"
            label="Mobile number"
            hint="We’ll call or WhatsApp you on this number to confirm your order."
            error={errors.phone}
          >
            <input
              id="f-phone"
              value={form.phone}
              onChange={set("phone")}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="077 123 4567"
              className="field"
              aria-invalid={!!errors.phone}
            />
          </Field>
          <Field id="email" label="Email (optional)" error={errors.email}>
            <input
              id="f-email"
              value={form.email}
              onChange={set("email")}
              type="email"
              inputMode="email"
              autoComplete="email"
              className="field"
              aria-invalid={!!errors.email}
            />
          </Field>
        </Section>

        <Section title="Delivery address">
          {customerData && customerData.addresses.length > 0 && (
            <div className="space-y-2 pb-1">
              <p className="eyebrow text-ink/60">Saved addresses</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {customerData.addresses.map((addr) => {
                  const isSelected = selectedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setSelectedAddressId(addr.id);
                        setForm((f) => ({
                          ...f,
                          name: addr.recipient_name || f.name,
                          phone: addr.phone || f.phone,
                          address: addr.address,
                          city: addr.city,
                          district: addr.district,
                        }));
                        if (errors.address) setErrors((x) => ({ ...x, address: undefined }));
                        if (errors.city) setErrors((x) => ({ ...x, city: undefined }));
                        if (errors.district) setErrors((x) => ({ ...x, district: undefined }));
                      }}
                      className={`relative rounded-xl border p-3.5 text-left transition ${
                        isSelected
                          ? "border-olive bg-sage-soft/50 ring-1 ring-olive"
                          : "border-line bg-ivory hover:border-ink/30"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs tracking-wider uppercase text-charcoal">
                          {addr.label}
                        </span>
                        {addr.is_default && (
                          <span className="rounded-full bg-olive/10 px-2 py-0.5 text-[10px] font-medium text-olive">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-medium text-charcoal line-clamp-1">
                        {addr.recipient_name} · {addr.phone}
                      </p>
                      <p className="text-xs text-ink/70 line-clamp-1">
                        {addr.address}, {addr.city}
                      </p>
                      <p className="text-[11px] text-ink/50">{addr.district}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <Field id="address" label="House number and street" error={errors.address}>
            <input
              id="f-address"
              value={form.address}
              onChange={set("address")}
              autoComplete="street-address"
              className="field"
              aria-invalid={!!errors.address}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="city" label="City or town" error={errors.city}>
              <input
                id="f-city"
                value={form.city}
                onChange={set("city")}
                autoComplete="address-level2"
                className="field"
                aria-invalid={!!errors.city}
              />
            </Field>
            <Field id="district" label="District" error={errors.district}>
              <select
                id="f-district"
                value={form.district}
                onChange={set("district")}
                className="field appearance-none"
                aria-invalid={!!errors.district}
              >
                <option value="">Choose a district</option>
                {DISTRICTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>
          </div>
          {customerData && (
            <label className="flex items-center gap-2.5 pt-1 text-xs text-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={saveAddressToAccount}
                onChange={(e) => setSaveAddressToAccount(e.target.checked)}
                className="size-4 rounded border-line text-olive accent-olive"
              />
              <span>Save this address to my Almera account for future orders</span>
            </label>
          )}
        </Section>

        <Section title="Delivery method">
          <div className="space-y-2.5">
            {(Object.keys(DELIVERY) as DeliveryMethod[]).map((m) => {
              const d = DELIVERY[m];
              const free = t.freeDelivery;
              return (
                <Choice
                  key={m}
                  name="method"
                  checked={method === m}
                  onChange={() => setMethod(m)}
                  title={d.label}
                  sub={`${d.eta}. ${formatLKR(d.firstPiece)} for the first piece, ${formatLKR(d.extraPiece)} for each extra piece.`}
                  right={free ? "Free" : formatLKR(t.baseDelivery)}
                />
              );
            })}
          </div>
        </Section>

        <Section title="Payment">
          <div className="space-y-2.5">
            {CARD_PAYMENTS_ENABLED && (
              <Choice
                name="payment"
                checked={payment === "card"}
                onChange={() => setPayment("card")}
                title="Debit or Credit Card"
                sub="Pay securely online with Visa, Mastercard or local cards via Payments.lk. Your items are held for 15 minutes while you enter your details."
              />
            )}
            <Choice
              name="payment"
              checked={payment === "cod"}
              onChange={() => setPayment("cod")}
              title="Cash on delivery"
              sub={
                finalTotal > COD_DEPOSIT_THRESHOLD
                  ? `Pay ${formatLKR(COD_MIN_DEPOSIT)} advance commitment deposit via bank transfer; pay the remaining ${formatLKR(Math.max(0, finalTotal - COD_MIN_DEPOSIT))} in cash to the courier on delivery.`
                  : "Pay the courier in cash when your parcel arrives."
              }
            />
            <Choice
              name="payment"
              checked={payment === "bank"}
              onChange={() => setPayment("bank")}
              title="Bank transfer"
              sub="Transfer directly to our bank account using your mobile number as the reference and upload your payment slip (image or PDF < 1 MB) below. You have a 1-hour reservation window to complete payment."
            />
          </div>
          {payment === "card" && (
            <div className="mt-3 rounded-2xl border border-sage-deep/30 bg-sage-soft/40 p-4 text-xs text-ink/75">
              <p className="font-semibold text-charcoal">Upfront 15-Minute Inventory Hold</p>
              <p className="mt-1 leading-relaxed">
                When you click to pay, your items are immediately reserved in our inventory so no one else can purchase them while you enter your card details and OTP on Payments.lk.
              </p>
            </div>
          )}
          {requiresCodDeposit(payment, finalTotal) && (
            <div className="mt-3 rounded-2xl border border-gold/45 bg-ivory p-4 text-sm">
              <p className="eyebrow text-gold-deep">
                COD Advance Deposit Required (Orders above {formatLKR(COD_DEPOSIT_THRESHOLD)})
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink/75">
                For Cash on Delivery orders over {formatLKR(COD_DEPOSIT_THRESHOLD)}, a minimum{" "}
                <strong>{formatLKR(COD_MIN_DEPOSIT)} advance deposit</strong> via bank transfer is
                required to confirm dispatch. You will pay the remaining{" "}
                <strong>{formatLKR(Math.max(0, finalTotal - COD_MIN_DEPOSIT))}</strong> in cash when
                the courier delivers your parcel.
              </p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                <dt className="text-ink/60">Bank</dt>
                <dd className="font-medium">{COD_DEPOSIT_BANK.bank}</dd>
                <dt className="text-ink/60">Account name</dt>
                <dd className="font-medium">{COD_DEPOSIT_BANK.accountName}</dd>
                <dt className="text-ink/60">Account number</dt>
                <dd className="font-mono font-semibold">{COD_DEPOSIT_BANK.accountNumber}</dd>
                <dt className="text-ink/60">Branch</dt>
                <dd className="font-medium">{COD_DEPOSIT_BANK.branch}</dd>
              </dl>
            </div>
          )}
          {payment === "bank" && (
            <div ref={bankProofSectionRef}>
              <BankProofUploader
                amount={finalTotal}
                phoneReference={normalizedPhoneRef}
                onRequestPhoneFocus={() => {
                  const el = document.getElementById("f-phone");
                  el?.scrollIntoView({ behavior: "smooth", block: "center" });
                  el?.focus();
                }}
                holdExpiresAt={heldBankOrder?.holdExpiresAt ?? null}
                heldOrderNumber={heldBankOrder?.orderNumber ?? null}
                onStartHold={() => startBankHold({ silent: false })}
                onAccountNumberCopied={() => startBankHold({ silent: true })}
                startingHold={startingBankHold}
                file={bankProofFile}
                onFileChange={(f) => {
                  setBankProofFile(f);
                  if (f) setBankProofError(null);
                }}
                fileError={bankProofError}
                onFileError={setBankProofError}
                submitting={placing}
              />
            </div>
          )}
        </Section>

        <Section title="Anything we should know?">
          <textarea
            id="f-note"
            value={form.note}
            onChange={set("note")}
            rows={3}
            placeholder="Delivery instructions or stitching notes (optional)"
            className="field resize-none"
          />
        </Section>

        <div className="rounded-2xl bg-sage-soft/70 px-4 py-3.5 text-sm leading-relaxed">
          All sales are final: no exchanges, returns or refunds. By placing your order you confirm
          you’ve checked the sizing.
        </div>

        <button type="submit" disabled={placing} className="btn btn-primary w-full">
          {placing
            ? payment === "card"
              ? "Holding items & opening card payment…"
              : payment === "bank"
                ? "Uploading payment proof & placing order…"
                : "Placing your order…"
            : payment === "card"
              ? `Pay with card · ${formatLKR(finalTotal)}`
              : payment === "bank"
                ? `Confirm payment & place order · ${formatLKR(finalTotal)}`
                : `Place order · ${formatLKR(finalTotal)}`}
        </button>
      </form>

      <aside className="hidden lg:block">
        <div className="sticky top-8 rounded-[1.5rem] bg-ivory p-6">
          <h2 className="eyebrow text-ink/55">Order summary</h2>
          {summary}
        </div>
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="eyebrow mb-4 text-gold-deep">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={`f-${id}`} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-sm text-[#a5432f]" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-ink/55">{hint}</p>
      )}
    </div>
  );
}

function Choice({
  name,
  checked,
  onChange,
  title,
  sub,
  right,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  sub: string;
  right?: string;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition ${checked ? "border-ink bg-ivory" : "border-line bg-ivory/50 hover:border-ink/40"
        }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold ${checked ? "border-ink" : "border-ink/30"
          }`}
      >
        <span
          className={`size-2.5 rounded-full bg-ink transition ${checked ? "scale-100" : "scale-0"
            }`}
        />
      </span>
      <span className="flex-1">
        <span className="block font-medium">{title}</span>
        <span className="mt-0.5 block text-sm leading-snug text-ink/60">{sub}</span>
      </span>
      {right && <span className="text-sm font-semibold tabular-nums">{right}</span>}
    </label>
  );
}
