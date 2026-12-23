"use client";

import { salePrice } from "@/lib/sale";
import type { Product } from "@/lib/types";
import { useSale } from "@/lib/use-sale";
import { formatINR } from "@/lib/utils";

/**
 * What a product costs, and what it cost before. A page is made once and shown
 * many times, so this asks the clock: a sale's price never outlasts the sale.
 */
export function Price({
  product, className,
}: {
  product: Pick<Product, "pricePaise" | "usualPaise" | "compareAtPaise">;
  className?: string;
}) {
  const { pricePaise, usualPaise, compareAtPaise = 0 } = product;
  const on = useSale(pricePaise < usualPaise);
  const now = on ? salePrice(usualPaise) : usualPaise;
  const before = on ? usualPaise : compareAtPaise;
  return (
    <>
      <span className={className}>{formatINR(now)}</span>
      {before > now && <Was paise={before} />}
    </>
  );
}

/** An old price, crossed out. In a box of its own, so a link's underline doesn't cross it twice. */
export function Was({ paise }: { paise: number }) {
  return (
    <s className="relative ml-2 inline-block text-ink-faint">
      <span className="sr-only">was </span>
      {formatINR(paise)}
    </s>
  );
}

/** The good news under a total, in the handwriting of the note card. */
export function Saved({ paise }: { paise: number }) {
  if (paise <= 0) return null;
  return <p className="mt-1.5 font-hand text-xl leading-snug text-red-600">You save {formatINR(paise)} this Christmas.</p>;
}

/** Shows what's in it for as long as the sale is on. */
export function WhileOnSale({ whenMade, children }: { whenMade: boolean; children: React.ReactNode }) {
  return useSale(whenMade) ? children : null;
}
