import { removeBought } from "@/lib/cart";

/**
 * The order someone has gone off to pay for, and what's in it. People don't
 * always come back the way we sent them, so wherever they turn up next, we
 * know which order to ask about and what to take out of the cart.
 */
type Unfinished = { orderNumber: string; startedAt: number; lines: { productId: string; qty: number }[] };
const KEY = "katachi:paying";

function read(): Unfinished | null {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "null");
  } catch {
    return null; // storage is switched off, which only costs the convenience
  }
}

export function startedPaying(orderNumber: string, lines: Unfinished["lines"]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ orderNumber, startedAt: Date.now(), lines } satisfies Unfinished));
  } catch {}
}

export const unfinishedOrder = read;

/** The money has arrived: what was bought leaves the cart, once. */
export function finishedPaying(orderNumber: string) {
  const order = read();
  if (order?.orderNumber !== orderNumber) return;
  window.localStorage.removeItem(KEY);
  removeBought(order.lines);
}

/** "Waiting" is a bank that hasn't answered yet. "Unknown" is that we couldn't find out. */
export type PaymentState = "paid" | "waiting" | "unpaid" | "unknown";

export async function askIfPaid(orderNumber: string): Promise<PaymentState> {
  try {
    const response = await fetch("/api/orders/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderNumber }),
    });
    return (await response.json()).state ?? "unknown";
  } catch {
    return "unknown";
  }
}
