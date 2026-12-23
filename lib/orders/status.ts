import type { Order, OrderStatus } from "@/lib/db/schema";

/** How each step is described: to the customer, and in the admin. */
export const STATUS: Record<OrderStatus, { customer: string; owner: string }> = {
  pending_payment: { customer: "Waiting for payment", owner: "Not paid" },
  paid: { customer: "Confirmed", owner: "New" },
  processing: { customer: "Being printed", owner: "Printing" },
  shipped: { customer: "On its way", owner: "Shipped" },
  delivered: { customer: "Delivered", owner: "Delivered" },
  cancelled: { customer: "Cancelled", owner: "Cancelled" },
  refunded: { customer: "Refunded", owner: "Refunded" },
};

/** Where an order can go from here. Anything else is refused by the server. */
export const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: [],
  paid: ["processing", "shipped", "cancelled", "refunded"],
  processing: ["shipped", "cancelled", "refunded"],
  shipped: ["delivered", "refunded"],
  delivered: ["refunded"],
  cancelled: ["refunded"],
  refunded: [],
};

/** One step back, for when the wrong button was pressed. */
export const BACK: Partial<Record<OrderStatus, OrderStatus>> = {
  processing: "paid",
  shipped: "processing",
  delivered: "shipped",
};

/** Stock goes back on the shelf only if the piece never left us. */
export const returnsStock = (from: OrderStatus, to: OrderStatus) =>
  (from === "paid" || from === "processing") && (to === "cancelled" || to === "refunded");

/** "#000001", the way it's written on the note card. */
export const orderName = (order: Pick<Order, "number" | "orderNumber">) =>
  order.number === null ? order.orderNumber : `#${String(order.number).padStart(6, "0")}`;

/** What a sale took off an order. */
export const savedPaise = ({ subtotalPaise, shippingPaise, totalPaise }: Pick<Order, "subtotalPaise" | "shippingPaise" | "totalPaise">) =>
  Math.max(0, subtotalPaise + shippingPaise - totalPaise);

const TITLES = /^(mr|mrs|ms|miss|dr|prof|shri|sri|smt|er|ca|adv|col|capt|maj|lt)\.?$/i;

/** "Dr. Ayush Khurana" → "Ayush". */
export function firstName(fullName: string) {
  const words = fullName.trim().split(/\s+/);
  return words.find((word) => !TITLES.test(word)) ?? words[0] ?? "";
}
