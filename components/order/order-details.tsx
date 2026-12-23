import Image from "next/image";
import { Kanji } from "@/components/logo";
import type { Order, OrderItem, OrderStatus } from "@/lib/db/schema";
import { savedPaise, STATUS } from "@/lib/orders/status";
import { cn, formatDay, formatINR } from "@/lib/utils";

const STEPS: OrderStatus[] = ["paid", "processing", "shipped", "delivered"];
const ADDRESS: Partial<Record<OrderStatus, string>> = { delivered: "Delivered to", cancelled: "Address", refunded: "Address" };

/** Where an order has got to, what's in it, and where it's going. */
export function OrderDetails({ order, items }: { order: Order; items: OrderItem[] }) {
  const at = STEPS.indexOf(order.status);
  const dates: Partial<Record<OrderStatus, Date | null>> = { paid: order.paidAt, shipped: order.shippedAt, delivered: order.deliveredAt };

  return (
    <div className="mx-auto max-w-7xl px-6 pt-14 sm:px-8 sm:pt-20">
      {at >= 0 && (
        <ol className="mb-14 grid gap-x-4 gap-y-5 sm:mb-20 sm:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step} aria-current={i === at ? "step" : undefined} className={cn("border-t-2 pt-4", i <= at ? "border-navy-800" : "border-line")}>
              <span className={cn("block font-display text-xl", i > at && "text-ink-faint")}>{STATUS[step].customer}</span>
              {i <= at && dates[step] && <span className="mt-0.5 block text-sm text-ink-faint">{formatDay(dates[step])}</span>}
            </li>
          ))}
        </ol>
      )}

      <div className="grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-20">
        <div>
          <ul className="divide-y divide-line border-y border-line">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-5 py-4">
                <span className="relative flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-card bg-paper-soft">
                  {item.imageUrl ? (
                    <Image src={item.imageUrl} alt="" fill sizes="64px" className="object-cover" />
                  ) : (
                    <Kanji className="w-6 text-ink/20" />
                  )}
                </span>
                <span className="min-w-0 flex-1 break-words font-display text-xl leading-tight">
                  {item.productName}
                  {item.qty > 1 && <span className="text-ink-faint"> × {item.qty}</span>}
                </span>
                <span>{formatINR(item.unitPricePaise * item.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2">
            <div className="flex justify-between text-ink-soft">
              <dt>Delivery</dt>
              <dd>Free</dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt>Total</dt>
              <dd className="font-display text-3xl">{formatINR(order.totalPaise)}</dd>
            </div>
            {savedPaise(order) > 0 && (
              <div className="flex justify-between text-sm text-ink-faint">
                <dt>Saved in the sale</dt>
                <dd>{formatINR(savedPaise(order))}</dd>
              </div>
            )}
            {order.gstPaise > 0 && (
              <div className="flex justify-between text-sm text-ink-faint">
                <dt>Includes GST</dt>
                <dd>{formatINR(order.gstPaise)}</dd>
              </div>
            )}
          </dl>
        </div>

        <div>
          <h2 className="font-display text-2xl">{ADDRESS[order.status] ?? "Going to"}</h2>
          <address className="mt-4 break-words not-italic leading-relaxed text-ink-soft">
            {[
              order.contactName,
              order.shippingAddressLine1,
              order.shippingAddressLine2,
              `${order.shippingCity}, ${order.shippingState} ${order.shippingPincode}`,
              order.contactPhone,
            ].map((line, i) => line && <span key={i} className="block">{line}</span>)}
          </address>
        </div>
      </div>
    </div>
  );
}
