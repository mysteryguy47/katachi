import Link from "next/link";
import type { Order, OrderItem, OrderStatus } from "@/lib/db/schema";
import { orderName, STATUS } from "@/lib/orders/status";
import { cn, formatINR, formatMoment } from "@/lib/utils";

export function StatusPill({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        "inline-block justify-self-end whitespace-nowrap rounded-full px-3 py-1 text-sm",
        status === "paid" && "bg-navy-800 text-paper",
        (status === "processing" || status === "shipped") && "bg-navy-100",
        !["paid", "processing", "shipped"].includes(status) && "border border-line text-ink-soft",
      )}
    >
      {STATUS[status].owner}
    </span>
  );
}

export const itemsInWords = (items: OrderItem[]) =>
  items.map((item) => (item.qty > 1 ? `${item.productName} × ${item.qty}` : item.productName)).join(", ");

export function OrderList({ orders }: { orders: { order: Order; items: OrderItem[] }[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {orders.map(({ order, items }) => (
        <li key={order.id}>
          <Link href={`/admin/orders/${order.id}`} className="group grid grid-cols-[1fr_auto] items-start gap-x-6 gap-y-1.5 py-5">
            <span className="min-w-0 break-words font-display text-xl leading-tight group-hover:underline group-hover:underline-offset-4">
              {itemsInWords(items)}
            </span>
            <StatusPill status={order.status} />
            <span className="min-w-0 break-words text-[15px] text-ink-soft">
              {order.number !== null && `${orderName(order)}, `}
              {order.contactName}, {order.shippingCity}
            </span>
            <span className="text-right text-[15px] text-ink-soft">
              {formatINR(order.totalPaise)}
              <span className="block text-sm text-ink-faint">{formatMoment(order.paidAt ?? order.createdAt)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
