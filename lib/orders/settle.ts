import "server-only";
import { revalidatePath } from "next/cache";
import type { Order } from "@/lib/db/schema";
import { findPayment, isRefunded, type Payment } from "@/lib/zoho/payments";
import { moveOrder, recordPayment } from "./orders";

/**
 * Asks Zoho whether an order has been paid, and writes it down if it has.
 * Whoever hears first calls this: the shopper coming back, Zoho's message to
 * us, or the owner. However many do, the order is paid once.
 */
export async function settle(order: Order): Promise<Payment["state"]> {
  if (order.status !== "pending_payment") return "paid";
  if (!order.gatewayOrderId) return "unpaid";
  const payment = await findPayment(order.gatewayOrderId);
  if (payment.state !== "paid") return payment.state;
  // Stock has changed, so the shop's pages are out of date.
  if (await recordPayment(order.gatewayOrderId, payment.id)) revalidatePath("/", "layout");
  return "paid";
}

/** Closes an order once all of its money has gone back. */
export async function settleRefund(order: Order) {
  if (!order.gatewayPaymentId || !(await isRefunded(order.gatewayPaymentId))) return;
  if (await moveOrder(order.id, order.status, "refunded")) revalidatePath("/", "layout");
}
