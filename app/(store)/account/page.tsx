import type { Metadata } from "next";
import Link from "next/link";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ReturnToOrder } from "@/components/checkout/return-to-order";
import { ButtonLink } from "@/components/ui/button";
import { getSessionUser, isAuthConfigured } from "@/lib/auth/session";
import { getOrdersOf } from "@/lib/orders/orders";
import { firstName, orderName, STATUS } from "@/lib/orders/status";
import { formatDay, formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

const TITLE = "break-words font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]";

export default async function AccountPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <div className="mx-auto grid max-w-7xl gap-12 px-6 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-2 lg:gap-20">
        <div>
          <h1 className={TITLE}>Your account.</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">
            {isAuthConfigured
              ? "Where your orders are, and how far along each one is."
              : "Accounts aren’t open yet. Your orders will be here once they are."}
          </p>
        </div>
        {isAuthConfigured && (
          <div className="max-w-md lg:pt-2">
            <SignInPanel />
          </div>
        )}
      </div>
    );
  }

  const orders = user.id ? await getOrdersOf(user.id) : [];

  return (
    <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16">
      <ReturnToOrder />
      <h1 className={TITLE}>{user.name ? `Hello, ${firstName(user.name)}.` : "Hello."}</h1>
      <p className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-2 text-[15px] text-ink-soft">
        <span className="min-w-0 break-words">{user.email}</span>
        {user.isAdmin && (
          <Link href="/admin" className="tap underline underline-offset-4 hover:text-ink">
            Open the admin
          </Link>
        )}
        <SignOutButton />
      </p>

      {orders.length === 0 ? (
        <div className="mt-14 border-t border-line pt-10">
          <h2 className="font-display text-3xl">No orders yet.</h2>
          <p className="mt-3 max-w-md leading-relaxed text-ink-soft">When there is one, you&rsquo;ll be able to follow it from here.</p>
          <ButtonLink href="/products" className="mt-7">
            See our lamps
          </ButtonLink>
        </div>
      ) : (
        <ul className="mt-12 divide-y divide-line border-y border-line sm:mt-16">
          {orders.map(({ order, items }) => (
            <li key={order.id}>
              <Link href={`/order/${order.orderNumber}`} className="group grid gap-x-8 gap-y-1 py-6 sm:grid-cols-[1fr_auto] sm:items-baseline">
                <span className="min-w-0 break-words font-display text-2xl leading-tight group-hover:underline group-hover:underline-offset-4">
                  {items.map((item) => (item.qty > 1 ? `${item.productName} × ${item.qty}` : item.productName)).join(", ")}
                </span>
                <span className="sm:text-right">{STATUS[order.status].customer}</span>
                <span className="text-[15px] text-ink-faint">
                  {orderName(order)}, {formatDay(order.paidAt ?? order.createdAt)}
                </span>
                <span className="text-[15px] text-ink-faint sm:text-right">{formatINR(order.totalPaise)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
