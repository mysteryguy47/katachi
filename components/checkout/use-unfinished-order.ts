"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { askIfPaid, finishedPaying, unfinishedOrder, type PaymentState } from "@/lib/orders/unfinished";

type LastTry = {
  state: Exclude<PaymentState, "paid">;
  /**
   * They were part way down the page when we found out. The Back button puts
   * people where they were, beside the button they pressed, so that's where to
   * tell them. The top would be out of sight.
   */
  below: boolean;
};

const HOUR = 3_600_000;
const ASK_AGAIN = 15_000;

/**
 * For someone who went off to pay. If it went through, this takes them to
 * their order. If it didn't, it returns how things stand, so the page can say.
 * While the bank is still deciding, it keeps asking.
 */
export function useUnfinishedOrder() {
  const router = useRouter();
  const [lastTry, setLastTry] = useState<LastTry>();

  useEffect(() => {
    let left = false;
    let timer: number | undefined;
    async function look() {
      window.clearTimeout(timer);
      const order = unfinishedOrder();
      if (!order) return;
      const answer = await askIfPaid(order.orderNumber);
      if (left) return;
      if (answer === "paid") {
        finishedPaying(order.orderNumber);
        router.replace(`/order/${order.orderNumber}`);
      } else if (Date.now() - order.startedAt < HOUR) {
        // Later than that, it's old news.
        setLastTry((before) => (before?.state === answer ? before : { state: answer, below: window.scrollY > 200 }));
        if (answer !== "unpaid") timer = window.setTimeout(look, ASK_AGAIN);
      }
    }
    void look();
    // The Back button can bring this page back exactly as it was left.
    const shown = (event: PageTransitionEvent) => void (event.persisted && look());
    window.addEventListener("pageshow", shown);
    return () => {
      left = true;
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", shown);
    };
  }, [router]);

  return lastTry;
}
