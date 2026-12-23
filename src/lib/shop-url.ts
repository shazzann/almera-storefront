"use client";

import { useSyncExternalStore } from "react";

const CHANGED = "shop-collection-change";
const isShopPath = (pathname: string) => pathname === "/shop" || pathname.startsWith("/shop/");

const readCollection = () => new URLSearchParams(window.location.search).get("collection");
let lastCollection: string | null = null;

function snapshot() {
  // The shop stays mounted but hidden while a product is open, so keep its last view until it returns.
  if (isShopPath(window.location.pathname)) lastCollection = readCollection();
  return lastCollection;
}

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** The collection opened with "See all colours", read from ?collection= in the address. */
export function useOpenCollection() {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

/** Moves between shop views without reloading: the products are already on the page. */
export function goToShopView(href: string) {
  const next = new URL(href, window.location.origin);
  if (next.pathname === window.location.pathname && next.searchParams.get("collection") === readCollection()) return;
  window.history.pushState(null, "", href);
  window.dispatchEvent(new Event(CHANGED));
}
