"use client";

import { useEffect } from "react";
import { finishedPaying } from "@/lib/orders/unfinished";

/** On a paid order's page: what was bought leaves the cart. */
export function FinishCheckout({ orderNumber }: { orderNumber: string }) {
  useEffect(() => finishedPaying(orderNumber), [orderNumber]);
  return null;
}
