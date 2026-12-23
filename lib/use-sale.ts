"use client";

import { useSyncExternalStore } from "react";
import { DAY, SALE, nightsLeft, saleOn } from "@/lib/sale";

/** The longest a timer can wait. */
const LONGEST = 2 ** 31 - 1;

/** Says so when the sale starts, at every midnight of it, when it ends, and on waking up from a sleep. */
function subscribe(changed: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wait = () => {
    const now = Date.now();
    if (now >= SALE.until) return;
    const next = saleOn(now) ? SALE.until - (nightsLeft(now) - 1) * DAY : SALE.from;
    timer = setTimeout(look, Math.min(next - now + 20, LONGEST));
  };
  const look = () => {
    clearTimeout(timer);
    changed();
    wait();
  };
  wait();
  document.addEventListener("visibilitychange", look);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", look);
  };
}

/**
 * Whether the sale is on right now, even on a page that was made before it
 * ended. `whenMade` is what that page said, so the two agree at first.
 */
export const useSale = (whenMade: boolean) => useSyncExternalStore(subscribe, () => saleOn(), () => whenMade);

/** How many nights of it are left, tonight included. */
export const useNights = (whenMade: number) => useSyncExternalStore(subscribe, () => nightsLeft(), () => whenMade);
