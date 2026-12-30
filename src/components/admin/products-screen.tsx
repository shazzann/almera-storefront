"use client";

import Image from "@/components/image";
import { useMemo, useState } from "react";
import { ChevronIcon, PlusIcon } from "@/components/icons";
import { FREE_SIZE, formatLKR, nameWithColour } from "@/lib/catalog";
import { useAdmin } from "./admin-app";
import { startBulkEdit } from "./bulk-editor";
import { EyeOffIcon } from "./admin-icons";
import { NEW_COLOUR_PREFIX, colourGroupOf, fromPrice, groupProducts, num, productInCategory, productPayload, stockRows, stockState, type ProductRow } from "./lib";
import { AdminSheet, Chip, EmptyState, SearchBox, StockRow, SwitchRow, TopBar } from "./ui";

const FILTERS = [
  { key: "all", label: "All", test: () => true },
  { key: "low", label: "Low or sold out", test: (p: ProductRow) => stockState(p) !== "ok" },
  { key: "hidden", label: "Hidden", test: (p: ProductRow) => p.is_active === false },
] as const;

/** Kept outside the screen so the chosen category is still set after editing a product. */
let rememberedCategory = "all";

export function resetProductCategory() {
  rememberedCategory = "all";
}

/** The search and filter inside a collection, kept so they are still set after editing one of its colours. */
let rememberedGroup = { id: "", filter: "all", query: "" };

const matchesTerm = (p: ProductRow, term: string) =>
  !term || [p.name, p.colour, p.fabric, p.subcategory, ...(p.categories ?? [])].join(" ").toLowerCase().includes(term);

export function ProductsScreen() {
  const { data, filter: urlFilter, go } = useAdmin();
  const [filter, setFilter] = useState(urlFilter ?? "all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(rememberedCategory);
  const [stocking, setStocking] = useState<ProductRow | null>(null);
  const [open, setOpen] = useState(false);

  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const term = query.trim().toLowerCase();

  const inCategory = useMemo(
    () => (category === "all" ? data.products : data.products.filter((p) => productInCategory(p, category))),
    [data.products, category],
  );

  const visible = useMemo(
    () =>
      groupProducts(inCategory.filter(active.test)).flatMap((colours) => {
        const matches = colours.filter((p) => matchesTerm(p, term));
        // A search for one colour lists that colour itself; a search for the collection shows the collection.
        return matches.length === colours.length ? [matches] : matches.map((p) => [p]);
      }),
    [inCategory, active, term],
  );

  function chooseCategory(next: string) {
    rememberedCategory = next;
    setCategory(next);
  }

  return (
    <>
      <TopBar title="products" subtitle={`${data.products.length} products · ${groupProducts(data.products).length} different designs`} />
      <div className="mx-auto max-w-3xl px-4 pt-4 pb-6">
        <SearchBox value={query} onChange={setQuery} placeholder="Name, colour or fabric" />
        <label className="relative mt-3 block">
          <span className="sr-only">Category</span>
          <select
            value={category}
            onChange={(e) => chooseCategory(e.target.value)}
            className={`field appearance-none pr-11 font-medium ${category !== "all" ? "border-ink" : ""}`}
          >
            <option value="all">All categories ({data.products.length})</option>
            {data.categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name} ({data.products.filter((p) => productInCategory(p, c.slug)).length})
              </option>
            ))}
          </select>
          <ChevronIcon className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 rotate-90 opacity-60" />
        </label>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {FILTERS.map((f) => (
            <Chip key={f.key} on={f.key === active.key} onClick={() => setFilter(f.key)} count={f.key === "all" ? undefined : inCategory.filter(f.test).length}>
              {f.label}
            </Chip>
          ))}
        </div>

        <div className="mt-4 space-y-2.5">
          {visible.length === 0 ? (
            <EmptyState
              title={term ? "no matches" : "nothing here"}
              body={term ? `Nothing matches “${query.trim()}”.` : data.products.length === 0 ? "Add your first product and it appears in the store right away." : "No products in this list right now."}
              action={
                data.products.length === 0 ? (
                  <button onClick={() => go({ view: "product", id: "new" })} className="btn btn-primary">Add product</button>
                ) : category !== "all" ? (
                  <button onClick={() => chooseCategory("all")} className="btn btn-ghost">Show all categories</button>
                ) : undefined
              }
            />
          ) : (
            visible.map((items) => {
              const p = items[0];
              const colours = colourGroupOf(p, data.products);
              // Once a search or filter narrows a collection to one colour, go straight to that colour.
              if (colours.length > 1 && (items.length > 1 || (!term && active.key === "all"))) {
                return (
                  <ProductGroupCard
                    key={p.colour_group}
                    colours={colours}
                    matching={active.key === "all" ? undefined : `${items.length} ${active.label.toLowerCase()}`}
                    onOpen={() => {
                      rememberedGroup = { id: p.colour_group!, filter: active.key, query: "" };
                      go({ view: "product-group", id: p.colour_group! });
                    }}
                  />
                );
              }
              return (
                <ProductRowCard
                  key={p.slug}
                  product={p}
                  onStock={() => {
                    setStocking(p);
                    setOpen(true);
                  }}
                />
              );
            })
          )}
        </div>
      </div>

      <button
        onClick={() => go({ view: "product", id: "new" })}
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex h-14 items-center gap-2 rounded-full bg-ink pr-5 pl-4 font-semibold text-ivory shadow-lg lg:bottom-6"
      >
        <PlusIcon className="size-5" /> Add product
      </button>

      <AdminSheet open={open} onClose={() => setOpen(false)} title="update stock">
        {stocking && <QuickStock key={stocking.slug} product={stocking} onDone={() => setOpen(false)} />}
      </AdminSheet>
    </>
  );
}

/** Every colour of one item, each with its own stock and edit page. */
export function ProductGroupScreen({ id }: { id: string | null }) {
  const { data, go, back } = useAdmin();
  const saved = rememberedGroup.id === id ? rememberedGroup : { filter: "all", query: "" };
  const [filter, setFilter] = useState<string>(saved.filter);
  const [query, setQuery] = useState(saved.query);
  const [stocking, setStocking] = useState<ProductRow | null>(null);
  const [open, setOpen] = useState(false);

  const colours = useMemo(
    () => data.products.filter((p) => id && p.colour_group === id).sort((a, b) => a.colour.localeCompare(b.colour)),
    [data.products, id],
  );
  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const term = query.trim().toLowerCase();
  const visible = colours.filter(active.test).filter((p) => !term || p.colour.toLowerCase().includes(term));

  const update = (next: { filter?: string; query?: string }) => {
    rememberedGroup = { id: id ?? "", filter, query, ...next };
    setFilter(rememberedGroup.filter);
    setQuery(rememberedGroup.query);
  };

  if (colours.length === 0) {
    return (
      <>
        <TopBar title="Collection" onBack={() => back({ view: "products" })} />
        <div className="mx-auto max-w-3xl px-4 pt-6">
          <EmptyState title="nothing here" body="This collection has no products any more." />
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar
        title={colours[0].name}
        subtitle={`${colours.length} ${colours.length === 1 ? "colour" : "colours"} · ${colours.reduce((sum, p) => sum + num(p.stock), 0)} in stock`}
        onBack={() => back({ view: "products" })}
      />
      <div className="mx-auto max-w-3xl px-4 pt-4 pb-6">
        <SearchBox value={query} onChange={(v) => update({ query: v })} placeholder="Find a colour" />
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {FILTERS.map((f) => (
            <Chip key={f.key} on={f.key === active.key} onClick={() => update({ filter: f.key })} count={f.key === "all" ? undefined : colours.filter(f.test).length}>
              {f.label}
            </Chip>
          ))}
        </div>
        {visible.length > 1 && (
          <button
            type="button"
            onClick={() => {
              startBulkEdit(visible.map((p) => p.slug));
              go({ view: "product-bulk", id: id! });
            }}
            className="mt-3 flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-line bg-ivory px-4 font-medium"
          >
            {visible.length === colours.length ? `Edit all ${colours.length} colours together` : `Edit these ${visible.length} colours together`}
            <ChevronIcon className="size-4 opacity-40" />
          </button>
        )}
        <div className="mt-4 space-y-2.5">
          {visible.length === 0 ? (
            <EmptyState title="no matches" body={term ? `No colour here matches “${query.trim()}”.` : "No colours in this list right now."} />
          ) : (
            visible.map((p) => (
              <ProductRowCard
                key={p.slug}
                product={p}
                inGroup
                onStock={() => {
                  setStocking(p);
                  setOpen(true);
                }}
              />
            ))
          )}
        </div>
      </div>

      <button
        onClick={() => go({ view: "product", id: `${NEW_COLOUR_PREFIX}${colours[0].slug}` })}
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex h-14 items-center gap-2 rounded-full bg-ink pr-5 pl-4 font-semibold text-ivory shadow-lg lg:bottom-6"
      >
        <PlusIcon className="size-5" /> Add colour
      </button>

      <AdminSheet open={open} onClose={() => setOpen(false)} title="update stock">
        {stocking && <QuickStock key={stocking.slug} product={stocking} onDone={() => setOpen(false)} />}
      </AdminSheet>
    </>
  );
}

function ProductGroupCard({ colours, matching, onOpen }: { colours: ProductRow[]; matching?: string; onOpen: () => void }) {
  const prices = colours.map(fromPrice);
  const low = Math.min(...prices);
  const soldOut = colours.filter((p) => stockState(p) === "out").length;
  const hidden = colours.filter((p) => p.is_active === false).length;
  const photos = colours.filter((p) => p.images?.[0]).slice(0, 3);

  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-[1.25rem] border border-line bg-ivory p-3 text-left">
      <span className="flex shrink-0 -space-x-9">
        {photos.map((p, i) => (
          <span key={p.slug} style={{ zIndex: photos.length - i }} className="relative h-24 w-[4.5rem] overflow-hidden rounded-xl bg-sage-soft ring-2 ring-ivory">
            <Image src={p.images[0]} alt="" fill sizes="72px" className="object-cover" />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1 py-0.5">
        <span className="line-clamp-2 leading-snug font-medium">{colours[0].name}</span>
        <span className="mt-1 block text-[0.92rem] font-semibold tabular-nums">
          {Math.max(...prices) > low && <span className="font-normal text-ink/60">From </span>}
          {formatLKR(low)}
        </span>
        <span className="mt-1 block text-[0.85rem] text-ink/65 tabular-nums">
          {colours.length} colours · {colours.reduce((sum, p) => sum + num(p.stock), 0)} in stock
        </span>
        {matching ? (
          <span className="mt-0.5 block text-[0.85rem] font-medium text-gold-deep">{matching}</span>
        ) : (
          (soldOut > 0 || hidden > 0) && (
            <span className="mt-0.5 block text-[0.85rem] text-[#a5432f]">
              {[soldOut > 0 && `${soldOut} sold out`, hidden > 0 && `${hidden} hidden`].filter(Boolean).join(" · ")}
            </span>
          )
        )}
      </span>
      <ChevronIcon className="size-5 shrink-0 opacity-40" />
    </button>
  );
}

function productPricingRange(p: ProductRow): {
  minMarkup: number | null;
  maxMarkup: number | null;
  minMargin: number;
  maxMargin: number;
  partial: boolean;
} | null {
  const margins: number[] = [];
  const markups: number[] = [];
  let hasMissing = false;
  const variants = p.product_variants ?? [];

  const pushPair = (price: number, cost: number) => {
    margins.push(((price - cost) / price) * 100);
    if (cost > 0) {
      markups.push(((price - cost) / cost) * 100);
    }
  };

  if (p.price_unstitched != null && num(p.price_unstitched) > 0) {
    const price = num(p.price_unstitched);
    const activeUnstitched = variants.find((v) => v.stitching === "unstitched");
    const cost = activeUnstitched?.cost_override ?? p.cost_unstitched;
    if (cost != null) {
      pushPair(price, num(cost));
    } else {
      hasMissing = true;
    }
  }

  if (p.price_stitched != null && num(p.price_stitched) > 0) {
    const price = num(p.price_stitched);
    const stitchedVariants = variants.filter((v) => v.stitching === "stitched");
    if (stitchedVariants.length > 0) {
      for (const v of stitchedVariants) {
        const cost = v.cost_override ?? p.cost_stitched;
        if (cost != null) {
          pushPair(price, num(cost));
        } else {
          hasMissing = true;
        }
      }
    } else if (p.cost_stitched != null) {
      pushPair(price, num(p.cost_stitched));
    } else {
      hasMissing = true;
    }
  }

  if (margins.length === 0) return null;
  return {
    minMarkup: markups.length > 0 ? Math.min(...markups) : null,
    maxMarkup: markups.length > 0 ? Math.max(...markups) : null,
    minMargin: Math.min(...margins),
    maxMargin: Math.max(...margins),
    partial: hasMissing,
  };
}

function ProductRowCard({ product: p, inGroup = false, onStock }: { product: ProductRow; inGroup?: boolean; onStock: () => void }) {
  const { go } = useAdmin();
  const label = nameWithColour({ name: p.name, colour: p.colour, colourGroup: p.colour_group });
  const state = stockState(p);
  const hidden = p.is_active === false;
  const editId = p.id ?? p.slug;
  const pricing = productPricingRange(p);

  return (
    <div className="flex overflow-hidden rounded-[1.25rem] border border-line bg-ivory">
      <button onClick={() => go({ view: "product", id: editId })} className="flex min-w-0 flex-1 gap-3 p-3 text-left" aria-label={`Edit ${label}`}>
        <span className="relative h-24 w-[4.5rem] shrink-0 overflow-hidden rounded-xl bg-sage-soft">
          {p.images?.[0] && <Image src={p.images[0]} alt="" fill sizes="72px" className={`object-cover ${hidden ? "opacity-50" : ""}`} />}
          {hidden && (
            <span className="absolute inset-0 grid place-items-center text-ink"><EyeOffIcon className="size-5" /></span>
          )}
        </span>
        <span className="min-w-0 flex-1 py-0.5">
          <span className="line-clamp-2 leading-snug font-medium">{inGroup ? p.colour || p.name : label}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[0.92rem] font-semibold tabular-nums">{formatLKR(fromPrice(p))}</span>
            {pricing !== null ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[0.72rem] font-semibold tabular-nums ${
                  pricing.minMargin >= 35
                    ? "bg-sage-soft text-sage-deep"
                    : pricing.minMargin >= 15
                      ? "bg-gold/18 text-gold-deep"
                      : "bg-[#a5432f]/12 text-[#a5432f]"
                }`}
              >
                {pricing.minMarkup !== null && pricing.maxMarkup !== null
                  ? Math.round(pricing.minMarkup) === Math.round(pricing.maxMarkup)
                    ? `${Math.round(pricing.minMarkup)}% markup`
                    : `${Math.round(pricing.minMarkup)}–${Math.round(pricing.maxMarkup)}% markup`
                  : `${Math.round(pricing.minMargin)}% margin`}
                {pricing.partial ? " (partial)" : ""}
              </span>
            ) : (
              <span className="rounded-full bg-mist px-2 py-0.5 text-[0.72rem] font-medium text-ink/55">
                No cost
              </span>
            )}
            {p.is_featured && <span className="rounded-full bg-sage-soft px-2 py-0.5 text-[0.72rem] font-medium text-sage-deep">Show first</span>}
          </span>
          {hidden && <span className="mt-1 block text-[0.82rem] text-ink/60">Hidden from store</span>}
        </span>
      </button>
      <button
        onClick={onStock}
        aria-label={`Update stock for ${label}, ${num(p.stock)} left`}
        className={`flex w-[4.75rem] shrink-0 flex-col items-center justify-center border-l border-line ${state === "out" ? "bg-[#a5432f]/10 text-[#a5432f]" : state === "low" ? "bg-gold/15 text-gold-deep" : ""}`}
      >
        <span className="text-[1.35rem] leading-none font-semibold tabular-nums">{num(p.stock)}</span>
        <span className="mt-1 text-[0.72rem] font-medium">{state === "out" ? "sold out" : "in stock"}</span>
      </button>
    </div>
  );
}

function QuickStock({ product: p, onDone }: { product: ProductRow; onDone: () => void }) {
  const { source, run } = useAdmin();
  const label = nameWithColour({ name: p.name, colour: p.colour, colourGroup: p.colour_group });
  const rows = stockRows(p);
  const [unstitched, setUnstitched] = useState(rows.unstitched ?? 0);
  const [sizes, setSizes] = useState<Record<string, number>>(Object.fromEntries(rows.stitched.map((s) => [s.size, s.qty])));
  const [visible, setVisible] = useState(p.is_active !== false);
  const [busy, setBusy] = useState(false);
  const total = (rows.unstitched != null ? unstitched : 0) + Object.values(sizes).reduce((a, b) => a + b, 0);

  async function save() {
    setBusy(true);
    const ok = await run(
      () =>
        source.saveProduct(
          productPayload(p, {
            stock: total,
            unstitched_stock: rows.unstitched != null ? unstitched : null,
            size_stocks: sizes,
            is_active: visible,
          }),
        ),
      `${label} updated`,
    );
    setBusy(false);
    if (ok) onDone();
  }

  return (
    <div className="p-5">
      <p className="font-medium">{label}</p>
      <div className="mt-2 divide-y divide-line">
        {rows.unstitched != null && <StockRow label="Unstitched" value={unstitched} onChange={setUnstitched} />}
        {rows.stitched.map((s) => (
          <StockRow
            key={s.size}
            label={
              s.size === FREE_SIZE
                ? rows.unstitched != null
                  ? `Stitched · ${FREE_SIZE}`
                  : FREE_SIZE
                : rows.unstitched != null
                  ? `Stitched ${s.size}`
                  : `Size ${s.size}`
            }
            value={sizes[s.size] ?? 0}
            onChange={(v) => setSizes((cur) => ({ ...cur, [s.size]: v }))}
          />
        ))}
      </div>
      <div className="mt-2 border-t border-line">
        <SwitchRow label="Show in store" checked={visible} onChange={setVisible} />
      </div>
      <button onClick={save} disabled={busy} className="btn btn-primary mt-3 w-full">{busy ? "Saving…" : `Save · ${total} in stock`}</button>
    </div>
  );
}
