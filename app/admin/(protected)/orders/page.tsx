import type { Metadata } from "next";
import Link from "next/link";
import { OrderList } from "@/components/admin/order-list";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/session";
import type { OrderStatus } from "@/lib/db/schema";
import { findOrders, getOrdersByStatus, getOrderTotals } from "@/lib/orders/orders";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

const VIEWS: Record<string, { label: string; statuses: OrderStatus[]; empty: string }> = {
  open: { label: "To do", statuses: ["paid", "processing"], empty: "Nothing to print. New orders show up here." },
  sent: { label: "On the way", statuses: ["shipped"], empty: "Nothing on the way." },
  done: { label: "Done", statuses: ["delivered", "cancelled", "refunded"], empty: "Nothing finished yet." },
  unpaid: {
    label: "Not paid",
    statuses: ["pending_payment"],
    empty: "Nobody has left without paying.",
  },
};

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const params = await searchParams;
  const find = String([params.find].flat()[0] ?? "").trim().slice(0, 100);
  const key = String([params.show].flat()[0]);
  const show = Object.hasOwn(VIEWS, key) ? key : "open";
  const view = VIEWS[show];

  const [orders, { count }] = await Promise.all([find ? findOrders(find) : getOrdersByStatus(view.statuses), getOrderTotals()]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Orders</h1>
        <form action="/admin/orders" role="search" className="flex w-full gap-2 sm:w-auto">
          <input
            type="search"
            name="find"
            defaultValue={find}
            key={find}
            aria-label="Find an order"
            placeholder="Number, name or phone"
            className="h-11 min-w-0 flex-1 rounded-full border border-ink/20 bg-white/60 px-5 text-base placeholder:text-ink-faint sm:w-64"
          />
          <Button type="submit" variant="outline">
            Find
          </Button>
        </form>
      </div>

      {find ? (
        <p className="mt-9 text-ink-soft">
          {orders.length === 0 ? `Nothing found for “${find}”. ` : `Found for “${find}”. `}
          <Link href="/admin/orders" className="tap underline underline-offset-4 hover:text-ink">
            Show all orders
          </Link>
        </p>
      ) : (
        <nav aria-label="Which orders" className="-mx-5 mt-9 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {Object.entries(VIEWS).map(([name, { label, statuses }]) => (
            <Link
              key={name}
              href={name === "open" ? "/admin/orders" : `/admin/orders?show=${name}`}
              aria-current={name === show ? "page" : undefined}
              className={cn(
                "flex h-11 shrink-0 items-center gap-2 rounded-full border px-5 text-[15px] transition-colors",
                name === show ? "border-navy-800 bg-navy-800 text-paper" : "border-ink/20 hover:border-ink",
              )}
            >
              {label}
              <span className={name === show ? "text-paper/75" : "text-ink-faint"}>{statuses.reduce((sum, status) => sum + count[status], 0)}</span>
            </Link>
          ))}
        </nav>
      )}

      <div className="mt-6">
        {show === "unpaid" && !find && orders.length > 0 && (
          <p className="mb-6 max-w-xl leading-relaxed text-ink-soft">
            These people got as far as the payment and stopped. No money has arrived, so there&rsquo;s nothing to send.
          </p>
        )}
        {orders.length > 0 ? <OrderList orders={orders} /> : !find && <p className="border-t border-line pt-8 text-ink-soft">{view.empty}</p>}
        {orders.length === 200 && <p className="mt-6 text-[15px] text-ink-soft">These are the newest 200. Use the search for older ones.</p>}
      </div>
    </div>
  );
}
