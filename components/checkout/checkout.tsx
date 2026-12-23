"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Saved } from "@/components/price";
import { ButtonLink } from "@/components/ui/button";
import { Waiting } from "@/components/waiting";
import { useCart } from "@/lib/cart";
import { formatINR, gstIncluded } from "@/lib/utils";
import { DetailsForm, type Known } from "./details-form";
import { useUnfinishedOrder } from "./use-unfinished-order";

const TITLE = "font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]";

/** What to say to someone who's back from paying, when their order isn't paid. */
const LAST_TRY = {
  unpaid: "That payment didn’t go through, so nothing has been ordered. Your cart is still here. If any money left your account, your bank will return it.",
  waiting: "Your bank is still working on that payment. If it goes through, your order will confirm itself and we’ll email you, so please don’t pay again yet.",
  unknown: "We couldn’t check your last payment just now. If money left your account, please don’t pay again: we’ll email you as soon as it reaches us.",
};

export function Checkout({ open, known }: { open: boolean; known: Known | null }) {
  const { loaded, lines, buyable, subtotalPaise, savedPaise, refresh } = useCart();
  const soldOut = lines.length > 0 && buyable.length === 0;

  const lastTry = useUnfinishedOrder();
  const notice = lastTry && LAST_TRY[lastTry.state];
  /** Whether the notes beside the lines are news, and not what the cart has already said. */
  const [checked, setChecked] = useState(false);
  useEffect(() => void refresh().then(() => setChecked(true)), [refresh]);
  useEffect(() => {
    // They were at the bottom of a form that has just gone, and the message is at the top.
    if (soldOut) window.scrollTo({ top: 0, behavior: "instant" });
  }, [soldOut]);

  if (!loaded) return <Waiting title="Check out." />;

  if (buyable.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16">
        <h1 className={TITLE}>{soldOut ? "Somebody got there first." : "Check out."}</h1>
        <p role={soldOut ? "alert" : undefined} className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">
          {soldOut ? "What you chose has sold out. You haven’t been charged." : "There’s nothing in your cart yet."}
        </p>
        <ButtonLink href="/products" size="lg" className="mt-9">
          See our lamps
        </ButtonLink>
      </div>
    );
  }

  const gst = buyable.reduce((sum, line) => sum + gstIncluded(line.pricePaise * line.qty, line.gstRate), 0);

  return (
    <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16">
      <h1 className={TITLE}>Check out.</h1>
      {notice && !lastTry.below && (
        <p role="alert" className="mt-7 max-w-xl border-l-2 border-red-600 pl-5 leading-relaxed">
          {notice}
        </p>
      )}
      <div className="mt-10 grid gap-12 sm:mt-12 lg:grid-cols-[1fr_22rem] lg:gap-20">
        <div className="min-w-0 max-lg:order-2">
          {!open ? (
            <div>
              <h2 className="font-display text-3xl leading-tight">We can&rsquo;t take payments just yet.</h2>
              <p className="mt-4 max-w-md leading-relaxed text-ink-soft">
                Your cart will keep. If you&rsquo;d rather not wait, write to us and we&rsquo;ll sort it out by hand.
              </p>
              <ButtonLink href="/contact" variant="outline" size="lg" className="mt-7">
                Write to us
              </ButtonLink>
            </div>
          ) : known ? (
            <>
              <p className="mb-9 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-[15px] text-ink-soft">
                <span className="min-w-0 break-words">Signed in as {known.accountEmail || known.email}</span>
                <SignOutButton redirectTo="/checkout" />
              </p>
              <DetailsForm known={known} lines={buyable} totalPaise={subtotalPaise} notice={lastTry?.below ? notice : undefined} />
            </>
          ) : (
            <div className="max-w-md">
              <SignInPanel />
              <p className="mt-7 border-t border-line pt-6 text-sm leading-relaxed text-ink-faint">
                An account keeps your orders and their tracking in one place, and saves you typing your address next time.
              </p>
            </div>
          )}
        </div>

        <section aria-label="Your order" className="h-fit border-y border-line py-6 lg:sticky lg:top-26">
          <ul className="space-y-3">
            {buyable.map((line) => (
              <li key={line.productId} className="flex justify-between gap-6">
                <span className="min-w-0 break-words text-ink-soft">
                  {line.name} × {line.qty}
                  {checked && line.note && <span className="mt-1 block text-sm text-ink">{line.note}</span>}
                </span>
                <span>{formatINR(line.pricePaise * line.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-baseline justify-between border-t border-line pt-5">
            <span>Total</span>
            <span className="font-display text-3xl">{formatINR(subtotalPaise)}</span>
          </div>
          <Saved paise={savedPaise} />
          <p className="mt-2 flex justify-between gap-6 text-sm text-ink-faint">
            <span>
              Delivery is free
              {gst > 0 && <span className="block">Includes {formatINR(gst)} GST</span>}
            </span>
            <Link href="/cart" className="tap h-fit underline underline-offset-4 hover:text-ink">
              Change
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
