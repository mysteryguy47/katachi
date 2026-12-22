"use client";

import { useUnfinishedOrder } from "./use-unfinished-order";

/** Shows nothing. If someone paid but never made it back, this takes them to their order. */
export function ReturnToOrder() {
  useUnfinishedOrder();
  return null;
}
