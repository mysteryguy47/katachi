"use client";

import { useEffect } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useUnfinishedOrder } from "@/components/checkout/use-unfinished-order";
import { Saved, Was } from "@/components/price";
import { ProductVisual } from "@/components/product-visual";
import { ButtonLink } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { Waiting } from "@/components/waiting";
import { useCart } from "@/lib/cart";
import { SITE } from "@/lib/site";
import type { CartLine } from "@/lib/types";
import { cn, formatINR } from "@/lib/utils";

const TITLE = "font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]";

export function Cart() {
  const { loaded, lines, buyable, subtotalPaise, savedPaise, setQty, removeItem, refresh } = useCart();
  useUnfinishedOrder();
  useEffect(() => void refresh(), [refresh]);

  if (!loaded) return <Waiting title="Your cart." />;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16">
        <h1 className={TITLE}>Your cart.</h1>
        <p className="mt-6 text-lg leading-relaxed text-ink-soft">Nothing in here yet.</p>
        <p className="text-lg leading-relaxed text-ink-soft">Lamps you choose will wait for you here.</p>
        <ButtonLink href="/products" size="lg" className="mt-9">
          See our lamps
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16">
      <h1 className={TITLE}>Your cart.</h1>
      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-16">
        <ul className="divide-y divide-line border-y border-line">
          {lines.map((line) => (
            <Line key={line.productId} line={line} setQty={setQty} removeItem={removeItem} />
          ))}
        </ul>

        <div className="h-fit lg:sticky lg:top-26">
          <div className="flex items-baseline justify-between">
            <span className="text-ink-soft">Total</span>
            <span className="font-display text-3xl">{formatINR(subtotalPaise)}</span>
          </div>
          <Saved paise={savedPaise} />
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            Delivery is free, anywhere in India.{SITE.gstin && " Prices include GST."}
          </p>
          {buyable.length > 0 && (
            <ButtonLink href="/checkout" size="lg" className="mt-7 w-full">
              Check out
            </ButtonLink>
          )}
        </div>
      </div>
    </div>
  );
}

function Line({
  line, setQty, removeItem,
}: {
  line: CartLine;
  setQty: (productId: string, qty: number) => void;
  removeItem: (productId: string) => void;
}) {
  const soldOut = line.available === 0;
  return (
    <li className="flex gap-4 py-6 sm:gap-6">
      <Link href={`/products/${line.slug}`} className="shrink-0" tabIndex={-1} aria-hidden>
        <ProductVisual image={line.image} name={line.name} sizes="128px" className={cn("h-32 w-26 sm:h-40 sm:w-32", soldOut && "opacity-50")} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/products/${line.slug}`} className="break-words font-display text-xl leading-tight hover:underline sm:text-2xl">
              {line.name}
            </Link>
            <p className="mt-1 text-sm text-ink-soft">
              {formatINR(line.pricePaise)}
              {line.usualPaise > line.pricePaise && <Was paise={line.usualPaise} />} each
            </p>
            {line.note && <p className="mt-1 text-sm text-ink">{line.note}</p>}
          </div>
          <button
            type="button"
            aria-label={`Remove ${line.name}`}
            onClick={() => removeItem(line.productId)}
            className="-mr-3 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-faint transition-colors hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {soldOut ? (
          <p className="text-[15px]">Sold out for now, so it isn&rsquo;t counted.</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Stepper value={line.qty} max={line.available} onChange={(qty) => setQty(line.productId, qty)} label={`How many ${line.name}`} />
            <span className="font-medium">{formatINR(line.pricePaise * line.qty)}</span>
          </div>
        )}
      </div>
    </li>
  );
}
