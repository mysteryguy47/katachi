"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";
import { askIfPaid } from "@/lib/orders/unfinished";

const WAITS = [0, 2, 3, 5, 8, 12, 20, 30]; // seconds: about a minute and a half in all
const SURE = 3; // tries, or ten seconds: by then "unpaid" isn't just Zoho being slow

const SAY = {
  asking: {
    title: "Checking your payment.",
    message: "This usually takes a few seconds. You can stay here, or close the page and wait for our email.",
  },
  unpaid: {
    title: "That payment didn’t go through.",
    message: "So nothing has been ordered, and your cart is still here. If any money left your account, your bank will return it.",
  },
  waiting: {
    title: "We haven’t heard from your bank yet.",
    message: "If money has left your account, your order will confirm itself and we’ll email you. If it hasn’t, nothing was charged and you can try again.",
  },
};

/** Shown on an order we haven't seen the money for yet. Keeps asking for a while. */
export function PaymentCheck({ orderNumber }: { orderNumber: string }) {
  const router = useRouter();
  const [state, setState] = useState<keyof typeof SAY>("asking");

  useEffect(() => {
    let stopped = false;
    void (async () => {
      for (const [tries, seconds] of WAITS.entries()) {
        await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
        if (stopped) return;
        const answer = await askIfPaid(orderNumber);
        if (stopped) return;
        if (answer === "paid") return router.refresh();
        if (answer === "unpaid" && tries >= SURE) return setState("unpaid");
      }
      setState("waiting");
    })();
    return () => {
      stopped = true;
    };
  }, [orderNumber, router]);

  return (
    <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16" aria-live="polite">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">
        {SAY[state].title}
      </h1>
      <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-soft">{SAY[state].message}</p>
      {state !== "asking" && (
        <ButtonLink href="/checkout" size="lg" className="mt-9">
          Back to checkout
        </ButtonLink>
      )}
    </div>
  );
}
