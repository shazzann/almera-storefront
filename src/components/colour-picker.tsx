"use client";

import Image from "@/components/image";
import Link from "next/link";
import { useCallback, useLayoutEffect, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import type { Product } from "@/lib/catalog";
import { Sheet } from "./sheet";

/** Up to this many colours fit in the row; items with more get a button that opens them all. */
const ROW_LIMIT = 8;

/** The colours shown beside the item: available ones first, always including the one being viewed. */
export function rowColours(current: Product, options: Product[]) {
  if (options.length <= ROW_LIMIT) return options;
  const row = soldOutLast(options).slice(0, ROW_LIMIT);
  return row.some((o) => o.slug === current.slug) ? row : [current, ...row.slice(0, ROW_LIMIT - 1)];
}

const soldOutLast = (options: Product[]) =>
  [...options].sort((a, b) => Number(a.stock <= 0) - Number(b.stock <= 0));

/** Each colour is its own listing with its own address, so these stay real links that can open in a new tab. */
export function ColourPicker({ current, options, onSelect }: { current: Product; options: Product[]; onSelect: (slug: string) => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const row = rowColours(current, options);

  // Close it if the page is hidden by a navigation, so it isn't open on return.
  useLayoutEffect(() => () => setOpen(false), []);

  const choose = (e: MouseEvent, slug: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onSelect(slug);
    if (open) {
      setOpen(false);
      window.scrollTo({ top: 0 });
    }
  };

  return (
    <div>
      <p className="text-sm" aria-live="polite">
        <span className="text-ink/60">Colour: </span>
        <span className="font-medium">{current.colour}</span>
      </p>
      <ul className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 py-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-wrap lg:px-1">
        {row.map((o) => (
          <li key={o.slug} className="w-[4.5rem] shrink-0">
            <Swatch option={o} active={o.slug === current.slug} sizes="72px" onChoose={choose} />
          </li>
        ))}
      </ul>
      {options.length > row.length && (
        <>
          <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="btn btn-ghost mt-4 w-full">
            See all {options.length} colours
          </button>
          {open &&
            createPortal(
              <Sheet open onClose={close} side="bottom" title={`${options.length} colours`}>
                <ul className="grid grid-cols-3 gap-x-3 gap-y-5 px-5 py-6">
                  {soldOutLast(options).map((o) => (
                    <li key={o.slug}>
                      <Swatch option={o} active={o.slug === current.slug} sizes="(min-width: 768px) 130px, 30vw" onChoose={choose} />
                    </li>
                  ))}
                </ul>
              </Sheet>,
              document.body,
            )}
        </>
      )}
    </div>
  );
}

function Swatch({
  option: o,
  active,
  sizes,
  onChoose,
}: {
  option: Product;
  active: boolean;
  sizes: string;
  onChoose: (e: MouseEvent, slug: string) => void;
}) {
  const soldOut = o.stock <= 0;
  return (
    <Link
      href={`/product/${o.slug}`}
      prefetch={false}
      onClick={(e) => onChoose(e, o.slug)}
      aria-current={active ? "true" : undefined}
      aria-label={`${o.colour}${soldOut ? ", sold out" : ""}`}
      className="block text-center"
    >
      <span className={`arch-soft relative block aspect-[3/4] overflow-hidden bg-sage-soft ${active ? "ring-2 ring-ink ring-offset-2 ring-offset-mist" : ""}`}>
        {o.images[0] && <Image src={o.images[0]} alt="" fill sizes={sizes} loading="lazy" className={`object-cover ${soldOut ? "opacity-45" : ""}`} />}
      </span>
      <span className={`mt-2 block text-xs leading-tight ${active ? "font-semibold" : "text-ink/70"}`}>{o.colour}</span>
      {soldOut && <span className="block text-[0.68rem] text-ink/55">Sold out</span>}
    </Link>
  );
}
