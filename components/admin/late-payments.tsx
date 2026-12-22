"use client";

import { useEffect } from "react";
import { findLatePayments } from "@/lib/actions/orders";

/** Shows nothing. If it finds a payment we'd missed, the page updates itself. */
export function LatePayments() {
  useEffect(() => {
    findLatePayments().catch(() => {}); // it's tried again next time
  }, []);
  return null;
}
