"use client";

import Image from "@/components/image";
import { useMemo, useState, type ReactNode } from "react";
import { CheckIcon } from "@/components/icons";
import { UNSTITCHED_STOCK, bulkPatch, bulkProblem, type BulkChanges, type BulkListChange } from "@/lib/bulk-edit";
import { FREE_SIZE, formatLKR } from "@/lib/catalog";
import { useAdmin } from "./admin-app";
import { num, stockRows, type ProductRow } from "./lib";
import { FABRICS, PIECES, TAGS } from "./product-editor";
import { AdminSheet, Card, EmptyState, Field, NumberInput, StickyBar, TopBar } from "./ui";

/** The colours listed when the owner opened this screen, so a search or filter carries over. */
let requested: string[] | null = null;

export function startBulkEdit(slugs: string[]) {
  requested = slugs;
}

const WAYS = [
  { way: "unstitched", label: "Unstitched" },
  { way: "stitched", label: "Stitched" },
] as const;

type AmountKey = `${"price" | "was_price" | "cost"}_${"unstitched" | "stitched"}`;
type TextKey = "name" | "description" | "fabric" | "care" | AmountKey;
const AMOUNT_KEYS: AmountKey[] = ["price_unstitched", "price_stitched", "was_price_unstitched", "was_price_stitched", "cost_unstitched", "cost_stitched"];
const WORD_KEYS = ["name", "description", "fabric", "care"] as const;

const isAmount = (key: TextKey): key is AmountKey => (AMOUNT_KEYS as string[]).includes(key);
const soldAs = (p: ProductRow, key: AmountKey) => (key.endsWith("_unstitched") ? p.price_unstitched : p.price_stitched) != null;
const count = (n: number) => `${n} ${n === 1 ? "colour" : "colours"}`;

/** Each product's own value as typed text, for the products the field applies to. */
function valuesOf(products: ProductRow[], key: TextKey) {
  if (isAmount(key)) return products.filter((p) => soldAs(p, key)).map((p) => (p[key] == null ? "" : String(num(p[key]))));
  return products.map((p) => p[key] ?? "");
}

/** The value they all have, or null when it differs. */
const sharedOf = (values: string[]) => (values.length > 0 && values.every((v) => v === values[0]) ? values[0] : null);

function rangeOf(values: string[]) {
  const amounts = values.filter((v) => v !== "").map(Number);
  if (amounts.length === 0) return "None";
  const low = Math.min(...amounts);
  const high = Math.max(...amounts);
  return low === high ? low.toLocaleString("en-LK") : `${low.toLocaleString("en-LK")}–${high.toLocaleString("en-LK")}`;
}

const listChange = (picked: Record<string, boolean>): BulkListChange | undefined => {
  const entries = Object.entries(picked);
  if (entries.length === 0) return undefined;
  return { add: entries.filter(([, on]) => on).map(([k]) => k), remove: entries.filter(([, on]) => !on).map(([k]) => k) };
};

export function BulkEditor({ id }: { id: string | null }) {
  const { data, source, run, refresh, back } = useAdmin();
  const colours = useMemo(
    () => data.products.filter((p) => id && p.id && p.colour_group === id).sort((a, b) => a.colour.localeCompare(b.colour)),
    [data.products, id],
  );
  const [left, setLeft] = useState<Set<string>>(() => {
    const asked = new Set(requested);
    const some = colours.some((p) => asked.has(p.slug));
    return new Set(some ? colours.filter((p) => !asked.has(p.slug)).map((p) => p.slug) : []);
  });
  const [choosing, setChoosing] = useState(false);
  // A missing key is untouched; null means "remove it from all of them".
  const [typed, setTyped] = useState<Partial<Record<TextKey, string | null>>>({});
  const [stock, setStock] = useState<Record<string, string>>({});
  const [categories, setCategories] = useState<Record<string, boolean>>({});
  const [tags, setTags] = useState<Record<string, boolean>>({});
  const [pieces, setPieces] = useState<Record<string, boolean>>({});
  const [type, setType] = useState<string | null | undefined>(undefined);
  const [visible, setVisible] = useState<boolean | undefined>(undefined);
  const [featured, setFeatured] = useState<boolean | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [review, setReview] = useState(false);
  const [saving, setSaving] = useState(false);

  const chosen = useMemo(() => colours.filter((p) => !left.has(p.slug)), [colours, left]);
  const parent = { view: "product-group", id: id ?? undefined };

  const changes = useMemo<BulkChanges>(() => {
    const next: BulkChanges = {};
    const changed = (key: TextKey): string | null | undefined => {
      const raw = typed[key];
      if (raw === undefined || raw === null) return raw;
      const value = raw.trim();
      const shared = sharedOf(valuesOf(chosen, key));
      // Leaving a mixed field empty keeps what each colour has.
      return value === shared || (shared === null && value === "") ? undefined : value;
    };
    for (const key of WORD_KEYS) {
      const value = changed(key);
      if (value === undefined) continue;
      if (key === "care") next.care = value || null;
      else next[key] = value ?? "";
    }
    for (const key of AMOUNT_KEYS) {
      const value = changed(key);
      if (value === undefined || !chosen.some((p) => soldAs(p, key))) continue;
      if (key === "price_unstitched" || key === "price_stitched") next[key] = num(value);
      else next[key] = value ? num(value) : null;
    }
    next.categories = listChange(categories);
    next.tags = listChange(tags);
    next.pieces = listChange(pieces);
    next.subcategory = type;
    next.is_active = visible;
    next.is_featured = featured;
    const amounts = Object.entries(stock).filter(([, v]) => v !== "");
    if (amounts.length > 0) next.stock = Object.fromEntries(amounts.map(([k, v]) => [k, num(v)]));
    return Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) as BulkChanges;
  }, [typed, stock, categories, tags, pieces, type, visible, featured, chosen]);

  const summary = useMemo(() => summarise(chosen, changes, (slug) => data.categories.find((c) => c.slug === slug)?.name ?? slug), [chosen, changes, data.categories]);

  if (colours.length === 0) {
    return (
      <>
        <TopBar title="Edit together" onBack={() => back(parent)} />
        <div className="mx-auto max-w-3xl px-4 pt-6">
          <EmptyState title="nothing here" body="This collection has no products any more." />
        </div>
      </>
    );
  }

  const setText = (key: TextKey, value: string | null | undefined) => {
    setTyped((cur) => {
      const next = { ...cur };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return next;
    });
    setErrors({});
  };

  const word = (key: (typeof WORD_KEYS)[number]) => {
    const shared = sharedOf(valuesOf(chosen, key));
    return { value: typed[key] ?? shared ?? "", mixed: shared === null };
  };

  const amountField = (key: AmountKey, label: string, hint?: string) => {
    const values = valuesOf(chosen, key);
    const shared = sharedOf(values);
    const removing = typed[key] === null;
    const removable = !key.startsWith("price") && shared === null && values.some((v) => v !== "");
    return (
      <div id={`bulk-${key}`}>
        <Field label={label} hint={shared === null && !removing ? `Now ${rangeOf(values)}` : hint} error={errors[key]}>
          <NumberInput
            value={typed[key] ?? (removing ? "" : (shared ?? ""))}
            onChange={(v) => setText(key, v)}
            prefix="Rs."
            placeholder={removing ? "Will be removed" : shared === null ? "Mixed" : undefined}
          />
        </Field>
        {removable && (
          <button type="button" onClick={() => setText(key, removing ? undefined : null)} className="min-h-11 text-[0.85rem] font-medium text-sage-deep underline underline-offset-4">
            {removing ? "Keep them" : "Remove from all"}
          </button>
        )}
      </div>
    );
  };

  const stockKeys = new Map<string, { label: string; amounts: number[] }>();
  for (const p of chosen) {
    const rows = stockRows(p);
    const entries = [
      ...(rows.unstitched != null ? [{ key: UNSTITCHED_STOCK, label: "Unstitched", qty: rows.unstitched }] : []),
      ...rows.stitched.map((s) => ({ key: s.size, label: s.size === FREE_SIZE ? FREE_SIZE : `Size ${s.size}`, qty: s.qty })),
    ];
    for (const e of entries) {
      const known = stockKeys.get(e.key);
      if (known) known.amounts.push(e.qty);
      else stockKeys.set(e.key, { label: e.label, amounts: [e.qty] });
    }
  }

  const selectable = data.categories.filter((c) => c.slug !== "ready-to-wear");
  const inCategory = (slug: string) => categories[slug] ?? chosen.some((p) => p.categories?.includes(slug));
  const types = Array.from(new Set(selectable.filter((c) => inCategory(c.slug)).flatMap((c) => c.subcategories ?? [])));
  const sharedType = sharedOf(chosen.map((p) => p.subcategory ?? ""));
  // Removing a category also drops the type, so show it as gone until one is chosen again.
  const losesType = chosen.some((p) => p.categories?.some((slug) => categories[slug] === false));
  const currentType = type === undefined ? (losesType ? "" : sharedType) : (type ?? "");

  function check() {
    const e: Record<string, string> = {};
    if (changes.name !== undefined && changes.name.length < 2) e.name = "Enter a name.";
    for (const key of ["price_unstitched", "price_stitched"] as const) {
      if (changes[key] !== undefined && changes[key] <= 0) e[key] = "Enter a price.";
    }
    if (Object.keys(e).length === 0) {
      for (const p of chosen) {
        const problem = bulkProblem(p, changes);
        if (problem) e[problem.field] ??= problem.message;
      }
    }
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) document.getElementById(`bulk-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    else setReview(true);
  }

  async function save() {
    setSaving(true);
    const ids = summary.touched.map((p) => p.id!);
    const ok = await run(() => source.bulkUpdateProducts(ids, changes), `${count(ids.length)} updated`);
    if (!ok) await refresh().catch(() => {});
    setSaving(false);
    setReview(false);
    if (ok) setTimeout(() => back(parent), 300);
  }

  const name = word("name");
  const description = word("description");
  const fabric = word("fabric");
  const care = word("care");

  return (
    <>
      <TopBar title="Edit together" subtitle={colours[0].name} onBack={() => back(parent)} />
      <div className="mx-auto max-w-3xl space-y-3 px-4 pt-4">
        <Card className="p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-semibold">{chosen.length === colours.length ? `All ${count(colours.length)}` : `${chosen.length} of ${count(colours.length)}`}</h2>
              <p className="mt-0.5 text-[0.85rem] leading-snug text-ink/60">Only what you change here is saved. Photos and colour names stay as they are.</p>
            </div>
            <button type="button" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)} className="min-h-11 shrink-0 rounded-full border border-line px-4 text-[0.9rem] font-medium">
              {choosing ? "Done" : "Choose"}
            </button>
          </div>
          {choosing && (
            <div className="mt-3">
              <div className="flex gap-2">
                <button type="button" onClick={() => setLeft(new Set())} className="min-h-11 rounded-full border border-line px-4 text-[0.9rem] font-medium">Select all</button>
                <button type="button" onClick={() => setLeft(new Set(colours.map((p) => p.slug)))} className="min-h-11 rounded-full border border-line px-4 text-[0.9rem] font-medium">Clear</button>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                {colours.map((p) => {
                  const on = !left.has(p.slug);
                  return (
                    <button
                      key={p.slug}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setLeft((cur) => {
                          const next = new Set(cur);
                          if (on) next.add(p.slug);
                          else next.delete(p.slug);
                          return next;
                        })
                      }
                      className="min-w-0 text-left"
                    >
                      <span className={`relative block aspect-[3/4] overflow-hidden rounded-xl bg-sage-soft ${on ? "ring-2 ring-ink" : "opacity-55"}`}>
                        {p.images?.[0] && <Image src={p.images[0]} alt="" fill sizes="(min-width: 640px) 110px, 22vw" className="object-cover" />}
                        {on && <span className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-ink text-ivory"><CheckIcon className="size-4" /></span>}
                      </span>
                      <span className="mt-1 block truncate text-[0.78rem]">{p.colour || p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>

        {chosen.length === 0 ? (
          <EmptyState title="no colours chosen" body="Choose at least one colour to edit." />
        ) : (
          <>
            {WAYS.map(({ way, label }) => {
              const sold = chosen.filter((p) => p[`price_${way}`] != null);
              if (sold.length === 0) return null;
              return (
                <Card key={way} className="space-y-3 p-4">
                  <div>
                    <h2 className="font-semibold">{label} prices</h2>
                    {sold.length < chosen.length && <p className="mt-0.5 text-[0.85rem] text-ink/60">Changes the {count(sold.length)} sold {label.toLowerCase()}.</p>}
                  </div>
                  <div className="grid grid-cols-2 items-start gap-3">
                    {amountField(`price_${way}`, "Price")}
                    {amountField(`was_price_${way}`, "Old price", "Shown crossed out")}
                  </div>
                  {amountField(
                    `cost_${way}`,
                    "Cost price (admin only)",
                    sold.some((p) => p.product_variants?.some((v) => v.stitching === way && v.cost_override != null)) ? "Sizes with their own cost keep it." : undefined,
                  )}
                </Card>
              );
            })}

            <Card className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Stock for each colour</h2>
                  <p className="mt-0.5 text-[0.85rem] leading-snug text-ink/60">Every chosen colour gets this number. Leave blank to keep what each one has.</p>
                </div>
                <button type="button" onClick={() => setStock(Object.fromEntries([...stockKeys.keys()].map((k) => [k, "0"])))} className="min-h-11 shrink-0 rounded-full border border-line px-4 text-[0.9rem] font-medium">
                  Sold out
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {[...stockKeys].map(([key, row]) => (
                  <Field key={key} label={row.label} hint={`Now ${rangeOf(row.amounts.map(String))}`}>
                    <NumberInput value={stock[key] ?? ""} onChange={(v) => setStock((cur) => ({ ...cur, [key]: v }))} placeholder="Keep" />
                  </Field>
                ))}
              </div>
            </Card>

            <Card className="space-y-4 p-4">
              <Choice label="In the store" value={visible} onChange={setVisible} on="Show" off="Hide" now={chosen.filter((p) => p.is_active !== false).length} total={chosen.length} state="shown" />
              <Choice label="First in the store" value={featured} onChange={setFeatured} on="Yes" off="No" now={chosen.filter((p) => p.is_featured).length} total={chosen.length} state="first" />
            </Card>

            <Card className="space-y-4 p-4">
              <div id="bulk-categories">
                <h2 className="font-semibold">Where they appear</h2>
                <Toggles
                  items={selectable.map((c) => ({ key: c.slug, label: c.name }))}
                  has={(p, key) => Boolean(p.categories?.includes(key))}
                  chosen={chosen}
                  picked={categories}
                  onChange={(next) => {
                    setCategories(next);
                    setType(undefined);
                    setErrors({});
                  }}
                />
                {errors.categories && <p role="alert" className="mt-2 text-[0.85rem] text-[#a5432f]">{errors.categories}</p>}
              </div>
              {types.length > 0 && (
                <div>
                  <p className="text-[0.9rem] font-medium">Type (optional){currentType === null && <span className="font-normal text-ink/60"> · mixed</span>}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {types.map((t) => {
                      const on = currentType === t;
                      return (
                        <button key={t} type="button" aria-pressed={on} onClick={() => setType(on ? (type === t ? undefined : null) : t === sharedType && !losesType ? undefined : t)} className={`min-h-11 rounded-full border px-4 text-[0.9rem] ${on ? "border-gold bg-gold/15 font-semibold" : "border-line"}`}>
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div>
                <p className="text-[0.9rem] font-medium">Labels</p>
                <Toggles items={TAGS} has={(p, key) => (p.tags as string[] | undefined)?.includes(key) ?? false} chosen={chosen} picked={tags} onChange={setTags} />
              </div>
            </Card>

            <Card className="space-y-4 p-4">
              <h2 className="font-semibold">Details</h2>
              <div id="bulk-name">
                <Field label="Name" hint="The store adds each colour’s name by itself." error={errors.name}>
                  <input value={name.value} onChange={(e) => setText("name", e.target.value)} placeholder={name.mixed ? "Mixed. Type to replace all" : ""} className="field" autoCapitalize="sentences" />
                </Field>
              </div>
              <Field label="Description">
                <textarea value={description.value} onChange={(e) => setText("description", e.target.value)} rows={3} placeholder={description.mixed ? "Mixed. Type to replace all" : ""} className="field resize-none" autoCapitalize="sentences" />
              </Field>
              <Field label="Fabric">
                <input value={fabric.value} onChange={(e) => setText("fabric", e.target.value)} placeholder={fabric.mixed ? "Mixed. Type to replace all" : ""} className="field" autoCapitalize="sentences" />
              </Field>
              <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
                {FABRICS.map((f) => (
                  <button key={f} type="button" onClick={() => setText("fabric", f)} className={`min-h-9 shrink-0 rounded-full border px-3 text-[0.85rem] ${fabric.value === f ? "border-ink bg-ink text-ivory" : "border-line"}`}>
                    {f}
                  </button>
                ))}
              </div>
              <div>
                <p className="text-[0.9rem] font-medium">What’s included</p>
                <Toggles
                  items={Array.from(new Set([...PIECES, ...chosen.flatMap((p) => p.pieces ?? [])])).map((p) => ({ key: p, label: p }))}
                  has={(p, key) => p.pieces?.includes(key) ?? false}
                  chosen={chosen}
                  picked={pieces}
                  onChange={setPieces}
                />
              </div>
              <Field label="Care instructions (optional)">
                <input value={care.value} onChange={(e) => setText("care", e.target.value)} placeholder={care.mixed ? "Mixed. Type to replace all" : "Dry clean for the first wash"} className="field" autoCapitalize="sentences" />
              </Field>
            </Card>
          </>
        )}
      </div>

      <StickyBar>
        <button onClick={check} disabled={saving || summary.lines.length === 0} className="btn btn-primary flex-1">
          {summary.lines.length === 0 ? "No changes yet" : "Review changes"}
        </button>
      </StickyBar>

      <AdminSheet open={review} onClose={() => setReview(false)} title={`change ${count(summary.touched.length)}?`}>
        <div className="p-5">
          <ul className="divide-y divide-line">
            {summary.lines.map((line) => (
              <li key={line.label} className="py-3 first:pt-0">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{line.label}</span>
                  <span className="shrink-0 text-[0.82rem] text-ink/60">{count(line.count)}</span>
                </span>
                <span className="mt-0.5 line-clamp-3 text-[0.92rem] break-words text-ink/75">{line.detail}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[0.9rem] leading-snug text-ink/60">The store updates right away. There’s no undo button, so check the numbers first.</p>
          <button onClick={save} disabled={saving} className="btn btn-primary mt-4 w-full">{saving ? "Saving…" : `Save to ${count(summary.touched.length)}`}</button>
          <button onClick={() => setReview(false)} disabled={saving} className="btn btn-ghost mt-2.5 w-full">Keep editing</button>
        </div>
      </AdminSheet>
    </>
  );
}

type Line = { label: string; detail: string; count: number };

/** What saving would really do, counting only the colours that end up different. */
function summarise(products: ProductRow[], changes: BulkChanges, categoryName: (slug: string) => string) {
  const patches = products.map((p) => ({ p, patch: bulkPatch(p, changes) }));
  const touched = new Set<ProductRow>(patches.filter((x) => Object.keys(x.patch).length > 0).map((x) => x.p));
  const lines: Line[] = [];
  const add = (label: string, detail: string, affected: ProductRow[]) => {
    if (affected.length === 0) return;
    affected.forEach((p) => touched.add(p));
    lines.push({ label, detail, count: affected.length });
  };
  const withKey = (key: keyof ReturnType<typeof bulkPatch>) => patches.filter((x) => key in x.patch).map((x) => x.p);
  const money = (v: number | null | undefined, before: ProductRow[], key: AmountKey) => {
    const was = rangeOf(before.map((p) => (p[key] == null ? "" : String(num(p[key])))));
    return `${v == null ? "Removed" : formatLKR(v)}${was === "None" ? "" : ` (was ${was})`}`;
  };

  for (const { way, label } of WAYS) {
    const price = withKey(`price_${way}`);
    add(`${label} price`, money(changes[`price_${way}`], price, `price_${way}`), price);
    const old = withKey(`was_price_${way}`);
    add(`${label} old price`, money(changes[`was_price_${way}`], old, `was_price_${way}`), old);
    const cost = changes[`cost_${way}`];
    if (cost !== undefined) {
      const affected = products.filter((p) => p[`price_${way}`] != null && (p[`cost_${way}`] == null ? null : num(p[`cost_${way}`])) !== cost);
      add(`${label} cost`, money(cost, affected, `cost_${way}`), affected);
    }
  }

  for (const [key, qty] of Object.entries(changes.stock ?? {})) {
    const current = (p: ProductRow) => {
      const rows = stockRows(p);
      return key === UNSTITCHED_STOCK ? rows.unstitched : rows.stitched.find((s) => s.size === key)?.qty;
    };
    const affected = products.filter((p) => current(p) != null && current(p) !== qty);
    const label = key === UNSTITCHED_STOCK ? "Unstitched stock" : key === FREE_SIZE ? `${FREE_SIZE} stock` : `Size ${key} stock`;
    add(label, `${qty} each (was ${rangeOf(affected.map((p) => String(current(p))))})`, affected);
  }

  add("In the store", changes.is_active ? "Shown" : "Hidden", withKey("is_active"));
  add("First in the store", changes.is_featured ? "Yes" : "No", withKey("is_featured"));

  const list = (change: BulkListChange | undefined, name: (key: string) => string) =>
    [change?.add.length ? `Add ${change.add.map(name).join(", ")}` : "", change?.remove.length ? `Remove ${change.remove.map(name).join(", ")}` : ""].filter(Boolean).join(" · ");
  add("Categories", list(changes.categories, categoryName), withKey("categories"));
  add("Type", changes.subcategory || "Removed", withKey("subcategory"));
  add("Labels", list(changes.tags, (key) => TAGS.find((t) => t.key === key)?.label ?? key), withKey("tags"));
  add("Name", changes.name ?? "", withKey("name"));
  add("Description", changes.description || "Removed", withKey("description"));
  add("Fabric", changes.fabric || "Removed", withKey("fabric"));
  add("What’s included", list(changes.pieces, (key) => key), withKey("pieces"));
  add("Care instructions", changes.care || "Removed", withKey("care"));

  return { lines, touched: products.filter((p) => touched.has(p)) };
}

function Choice({ label, value, onChange, on, off, now, total, state }: { label: string; value: boolean | undefined; onChange: (v: boolean | undefined) => void; on: string; off: string; now: number; total: number; state: string }) {
  const options: { text: ReactNode; value: boolean | undefined }[] = [
    { text: "Keep", value: undefined },
    { text: on, value: true },
    { text: off, value: false },
  ];
  return (
    <div>
      <p className="text-[0.9rem] font-medium">
        {label} <span className="font-normal text-ink/60">· {now} of {total} {state} now</span>
      </p>
      <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-mist p-1" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={`min-h-11 rounded-lg text-[0.9rem] font-medium ${value === o.value ? "bg-ivory shadow-sm" : "text-ink/65"}`}>
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Chips that turn something on or off for every colour, and show how many have it when it varies. */
function Toggles({
  items,
  has,
  chosen,
  picked,
  onChange,
}: {
  items: { key: string; label: string }[];
  has: (p: ProductRow, key: string) => boolean;
  chosen: ProductRow[];
  picked: Record<string, boolean>;
  onChange: (next: Record<string, boolean>) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {items.map(({ key, label }) => {
        const n = chosen.filter((p) => has(p, key)).length;
        const original = n === chosen.length ? true : n === 0 ? false : null;
        const state = picked[key] ?? original;
        const tap = () => {
          const next = { ...picked };
          // Mixed goes to all, then none, then back to how it was.
          if (original === null && picked[key] === false) delete next[key];
          else {
            next[key] = state !== true;
            if (next[key] === original) delete next[key];
          }
          onChange(next);
        };
        return (
          <button
            key={key}
            type="button"
            aria-pressed={state === null ? "mixed" : state}
            onClick={tap}
            className={`min-h-11 rounded-full border px-4 text-[0.9rem] font-medium ${state === true ? "border-ink bg-ink text-ivory" : state === null ? "border-dashed border-ink/50" : "border-line"}`}
          >
            {label}
            {state === null && <span className="ml-1.5 text-[0.78rem] font-normal text-ink/60">{n} of {chosen.length}</span>}
          </button>
        );
      })}
    </div>
  );
}
