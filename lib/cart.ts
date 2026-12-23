"use client";

import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { formatINR, photosOf } from "@/lib/utils";
import { priceAt, SALE } from "@/lib/sale";
import { MAX_QTY, type CartLine, type Product } from "@/lib/types";
import { useReady } from "@/lib/use-ready";

const KEY = "katachi:cart";
const EMPTY: CartLine[] = [];

const savedCart = z.array(
  z
    .object({
      productId: z.string().min(1),
      slug: z.string().min(1),
      name: z.string(),
      pricePaise: z.number().int().nonnegative(),
      usualPaise: z.number().int().nonnegative().optional(),
      gstRate: z.number().min(0).max(100).default(18),
      image: z.object({ url: z.string(), alt: z.string().optional() }).optional().catch(undefined),
      available: z.number().int().min(0).default(MAX_QTY),
      qty: z.number().int().min(1).transform((qty) => Math.min(qty, MAX_QTY)),
      note: z.string().optional(),
    })
    // Carts from before the first sale don't say what a price usually is.
    .transform((line) => ({ ...line, usualPaise: line.usualPaise ?? line.pricePaise })),
);

/**
 * The cart lives in the browser's storage, so it survives a closed tab and
 * stays the same in every open one. Anything unreadable counts as empty.
 */
let saved: string | null = null;
let lines: CartLine[] = EMPTY;
let storageWorks = true;

function read(): CartLine[] {
  if (!storageWorks) return lines;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw !== saved) {
      saved = raw;
      lines = raw ? parse(raw) : EMPTY;
    }
  } catch {
    storageWorks = false;
  }
  return lines;
}

function parse(raw: string): CartLine[] {
  try {
    const result = savedCart.safeParse(JSON.parse(raw));
    return result.success ? result.data : EMPTY;
  } catch {
    return EMPTY;
  }
}

function write(change: (current: CartLine[]) => CartLine[]) {
  lines = change(read());
  saved = JSON.stringify(lines);
  try {
    window.localStorage.setItem(KEY, saved);
  } catch {
    storageWorks = false; // full or switched off: keep the cart for this visit
  }
  window.dispatchEvent(new Event(KEY));
}

function subscribe(listener: () => void) {
  window.addEventListener(KEY, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(KEY, listener);
    window.removeEventListener("storage", listener);
  };
}

const clamp = (qty: number, available: number) => Math.max(1, Math.min(MAX_QTY, available, Math.round(qty)));

type Priced = Pick<CartLine, "pricePaise" | "usualPaise">;

/** Why something doesn't cost what it did when they put it in. */
function priceNote(before: Priced, now: Priced) {
  if (now.pricePaise === before.pricePaise) return undefined;
  if (now.pricePaise < now.usualPaise && before.pricePaise === now.usualPaise) return `Now ${SALE.percent}% off, in our ${SALE.name}.`;
  if (before.pricePaise < before.usualPaise && now.pricePaise === before.usualPaise) return `Our ${SALE.name} has ended, so this is back to its usual price.`;
  return `The price has changed from ${formatINR(before.pricePaise)}.`;
}

/** Asks the shop for today's prices and stock, and says what's different. */
async function refresh() {
  const ids = read().map((line) => line.productId);
  if (ids.length === 0) return;
  const response = await fetch(`/api/cart?ids=${ids.join(",")}`).catch(() => null);
  if (!response?.ok) return; // offline: keep what we had, the server checks again before paying
  const now: Omit<CartLine, "qty" | "note">[] = await response.json();
  write((all) =>
    all.map((line) => {
      const product = now.find((p) => p.productId === line.productId);
      if (!product) return { ...line, available: 0, note: undefined };
      const qty = clamp(line.qty, product.available);
      const note =
        product.available > 0 && qty < line.qty
          ? `We can send ${qty} right now, so we’ve changed the number.`
          : priceNote(line, product);
      return { ...line, ...product, image: product.image, qty, note };
    }),
  );
}

function addItem(product: Product, qty = 1) {
  const line: CartLine = {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    pricePaise: priceAt(product.usualPaise),
    usualPaise: product.usualPaise,
    gstRate: product.gstRate,
    image: photosOf(product)[0],
    available: product.available,
    qty: clamp(qty, product.available),
  };
  write((all) =>
    all.some((l) => l.productId === product.id)
      ? all.map((l) => (l.productId === product.id ? { ...line, qty: clamp(l.qty + qty, product.available) } : l))
      : [...all, line],
  );
}

const removeItem = (productId: string) => write((all) => all.filter((l) => l.productId !== productId));

const setQty = (productId: string, qty: number) =>
  write((all) => all.map((l) => (l.productId === productId ? { ...l, qty: clamp(qty, l.available), note: undefined } : l)));

/** Takes out what's been bought, and leaves anything put in since. */
export const removeBought = (bought: { productId: string; qty: number }[]) =>
  write((all) =>
    all.flatMap((line) => {
      const qty = line.qty - (bought.find((item) => item.productId === line.productId)?.qty ?? 0);
      return qty > 0 ? [{ ...line, qty }] : [];
    }),
  );

export function useCart() {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  // The server can't know what's in the cart, so the first paint shouldn't say.
  const loaded = useReady();

  return useMemo(() => {
    const buyable = lines.filter((l) => l.available > 0);
    return {
      loaded,
      lines,
      /** The lines that can be ordered today: everything but the sold out. */
      buyable,
      count: buyable.reduce((sum, l) => sum + l.qty, 0),
      subtotalPaise: buyable.reduce((sum, l) => sum + l.qty * l.pricePaise, 0),
      /** What the sale has taken off that. */
      savedPaise: buyable.reduce((sum, l) => sum + l.qty * (l.usualPaise - l.pricePaise), 0),
      addItem, removeItem, setQty, refresh,
    };
  }, [loaded, lines]);
}
