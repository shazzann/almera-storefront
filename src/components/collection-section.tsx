"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { formatLKR, startingPrice, type Collection } from "@/lib/catalog";
import { ProductCard } from "./product-card";

const PREVIEW_COUNT = 6;

/** One design on the shop page: a few of its colours, and a way to see the rest. */
export function CollectionSection({
  collection,
  href,
  onOpen,
  priority,
}: {
  collection: Collection;
  href: string;
  onOpen: (href: string) => void;
  priority: boolean;
}) {
  const { key, name, items } = collection;
  const preview = [...items].sort((a, b) => Number(a.stock === 0) - Number(b.stock === 0)).slice(0, PREVIEW_COUNT);
  const prices = items.map(startingPrice);
  const low = Math.min(...prices);
  const headingId = `collection-${key}`;

  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpen(href);
  };

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="display text-3xl sm:text-4xl">{name}</h2>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4">
        <p className="text-sm text-ink/70">
          {Math.max(...prices) > low && "From "}
          <span className="font-semibold text-ink">{formatLKR(low)}</span> · {items[0].fabric}
        </p>
        <Link
          href={href}
          prefetch={false}
          onClick={open}
          aria-label={`See all ${items.length} colours of ${name}`}
          className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 hover:text-sage-deep"
        >
          See all {items.length} colours
        </Link>
      </div>
      <ul className="no-scrollbar -mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-x-6 sm:overflow-visible sm:px-0 xl:grid-cols-4">
        {preview.map((p, i) => (
          <li
            key={p.slug}
            className={`w-[42vw] shrink-0 snap-start sm:w-auto ${i === 3 ? "sm:hidden xl:block" : i > 3 ? "sm:hidden" : ""}`}
          >
            <ProductCard
              product={p}
              colourOnly
              priority={priority && i < 3}
              sizes="(min-width: 1280px) 18vw, (min-width: 1024px) 24vw, (min-width: 640px) 31vw, 42vw"
            />
          </li>
        ))}
        {items.length > preview.length && (
          <li className="w-[42vw] shrink-0 snap-start sm:hidden">
            <Link
              href={href}
              prefetch={false}
              onClick={open}
              aria-hidden
              tabIndex={-1}
              className="arch-soft flex aspect-[3/4] flex-col items-center justify-center bg-ivory text-center"
            >
              <span className="display text-4xl">+{items.length - preview.length}</span>
              <span className="mt-1 text-sm text-ink/70">more colours</span>
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}
