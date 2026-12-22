import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { FilmIt } from "@/components/film-it";
import { FinishCheckout } from "@/components/order/finish-checkout";
import { OrderDetails } from "@/components/order/order-details";
import { PaymentCheck } from "@/components/order/payment-check";
import { LampScene } from "@/components/stage/lamp-scene";
import { ShareButton } from "@/components/stage/share-button";
import { getSessionUser } from "@/lib/auth/session";
import type { Order } from "@/lib/db/schema";
import { cleanName } from "@/lib/form/form";
import { getOrder } from "@/lib/orders/orders";
import { firstName, orderName } from "@/lib/orders/status";
import { formatDay, formatINR } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false },
  // The link in the email carries a key. Don't pass it on to other sites.
  referrer: "same-origin",
};

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[orderNumber]">) {
  const { orderNumber } = await params;
  const key = [(await searchParams).key].flat()[0];
  const [user, found] = await Promise.all([getSessionUser(), getOrder(orderNumber)]);

  // Theirs, the owner's, or opened from the link in their email.
  const allowed = found && (key === found.order.accessKey || user?.isAdmin || (user?.id && user.id === found.order.userId));
  if (!allowed) {
    if (user) notFound();
    return (
      <div className="mx-auto grid max-w-7xl gap-12 px-6 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-2 lg:gap-20">
        <div>
          <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">Your order.</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">
            Orders have names and addresses on them, so please sign in to see yours. The link in your email opens it too.
          </p>
        </div>
        <SignInPanel />
      </div>
    );
  }

  const { order, items } = found;
  if (order.status === "pending_payment") return <PaymentCheck orderNumber={orderNumber} />;

  const name = cleanName(firstName(order.contactName)).trim();
  const { title, message } = tell(order, name);
  const over = order.status === "cancelled" || order.status === "refunded";

  return (
    <>
      <FinishCheckout orderNumber={orderNumber} />
      {name && !over ? (
        <LampScene name={name}>
          <h1 className="font-display text-[clamp(2.5rem,10vw,4.75rem)] leading-[1.08]">{title}</h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-paper/80 xl:text-lg xl:leading-relaxed">{message}</p>
          <div className="mt-8 hidden items-center gap-x-5 gap-y-4 wide:flex wide:flex-wrap">
            <ShareButton name={name} />
            <p className="max-w-52 text-sm leading-relaxed text-paper/70">This is the lamp your name makes. It&rsquo;s yours to share.</p>
          </div>
        </LampScene>
      ) : (
        <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16">
          <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">{title}</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-soft">{message}</p>
        </div>
      )}
      {name && !over && (
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-6 pt-8 wide:hidden sm:px-8">
          <p className="text-[15px] leading-relaxed text-ink-soft">This is the lamp your name makes. It&rsquo;s yours to share.</p>
          <ShareButton name={name} variant="outline" size="md" />
        </div>
      )}
      <OrderDetails order={order} items={items} />
      {!over && (
        <div className="mx-auto max-w-7xl px-6 pt-16 sm:px-8 sm:pt-20">
          <FilmIt />
        </div>
      )}
      <p className="mx-auto max-w-7xl px-6 pt-14 text-[15px] text-ink-soft sm:px-8 sm:pt-16">
        Something not right?{" "}
        <Link href="/contact" className="text-ink underline underline-offset-4 hover:text-navy-700">
          Write to us
        </Link>{" "}
        and mention {orderName(order)}.
      </p>
    </>
  );
}

function tell(order: Order, name: string): { title: string; message: React.ReactNode } {
  const number = `Order ${orderName(order)}`;
  switch (order.status) {
    case "processing":
      return { title: "It’s being printed.", message: `${number} is on the printer now, one layer at a time. We’ll write the day it leaves us.` };
    case "shipped":
      return {
        title: "It’s on its way.",
        message: (
          <>
            {number} left us{order.shippedAt && ` on ${formatDay(order.shippedAt)}`}
            {order.courier && ` with ${order.courier}`}
            {order.trackingNumber && `, tracking number ${order.trackingNumber}`}.{" "}
            {order.trackingUrl && (
              <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="text-paper underline underline-offset-4">
                Follow it
              </a>
            )}
          </>
        ),
      };
    case "delivered":
      return { title: "It’s with you.", message: `${number} was delivered${order.deliveredAt ? ` on ${formatDay(order.deliveredAt)}` : ""}. Enjoy the light.` };
    case "cancelled":
      return { title: "This order was cancelled.", message: `${number} won’t be sent. If you’ve paid and haven’t heard about your refund, write to us.` };
    case "refunded":
      return { title: "This order was refunded.", message: `${number}: ${formatINR(order.totalPaise)} has gone back the way you paid. Banks can take a few days to show it.` };
    default:
      return { title: name ? `Thank you, ${name}.` : "Thank you.", message: `${number} is confirmed, and the details are on their way to ${order.contactEmail}.` };
  }
}
