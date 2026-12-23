import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderEmails } from "@/components/admin/order-emails";
import { OrderNote } from "@/components/admin/order-note";
import { OrderSteps } from "@/components/admin/order-steps";
import { StatusPill } from "@/components/admin/order-list";
import { CopyButton } from "@/components/copy-button";
import { requireAdmin } from "@/lib/auth/session";
import { emailsOn } from "@/lib/email/send";
import { getOrderForOwner } from "@/lib/orders/orders";
import { firstName, orderName, savedPaise } from "@/lib/orders/status";
import { formatINR, formatMoment } from "@/lib/utils";

export const metadata: Metadata = { title: "Order" };

const HEADING = "mb-4 font-display text-2xl leading-tight";
const LINK = "underline underline-offset-4 hover:text-navy-700";

export default async function AdminOrder({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const found = await getOrderForOwner((await params).id);
  if (!found) notFound();
  const { order, items } = found;

  const paid = order.number !== null;
  const address = [
    order.contactName,
    order.shippingAddressLine1,
    order.shippingAddressLine2,
    `${order.shippingCity}, ${order.shippingState} ${order.shippingPincode}`,
  ].filter((line): line is string => Boolean(line));
  const moments = [
    ["Paid", order.paidAt],
    ["Sent", order.status === "shipped" || order.status === "delivered" ? order.shippedAt : null],
    ["Arrived", order.status === "delivered" ? order.deliveredAt : null],
    ["Closed", order.status === "cancelled" || order.status === "refunded" ? order.closedAt : null],
  ].filter((row): row is [string, Date] => row[1] !== null);

  return (
    <div>
      <Link href="/admin/orders" className={`tap text-[15px] text-ink-soft ${LINK}`}>
        Orders
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">{paid ? orderName(order) : "Not paid"}</h1>
        {paid && <StatusPill status={order.status} />}
      </div>
      <p className="mt-3 text-[15px] text-ink-soft">
        {moments.length > 0
          ? moments.map(([label, date]) => `${label} ${formatMoment(date)}`).join(". ")
          : `Started ${formatMoment(order.createdAt)}. No money has arrived for this one.`}
      </p>

      <div className="mt-8">
        <OrderSteps
          id={order.id}
          status={order.status}
          emailTo={emailsOn && !order.shippedSentAt ? firstName(order.contactName) : ""}
          tracking={{ courier: order.courier ?? "", trackingNumber: order.trackingNumber ?? "", trackingUrl: order.trackingUrl ?? "" }}
          paymentId={order.gatewayPaymentId}
        />
      </div>

      <div className="mt-14 grid gap-14 md:grid-cols-[1fr_20rem] md:gap-16">
        <div className="min-w-0 space-y-14">
          <section>
            <h2 className={HEADING}>What to print</h2>
            <ul className="divide-y divide-line border-y border-line">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-5 py-4">
                  <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded-card bg-paper-soft">
                    {item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="64px" className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-display text-xl leading-tight">
                      {item.productName} × {item.qty}
                    </span>
                    {order.gstPaise > 0 && (
                      <span className="mt-1 block text-sm text-ink-faint">
                        HSN {item.hsnCode}, GST {item.gstRate}%
                      </span>
                    )}
                  </span>
                  <span>{formatINR(item.unitPricePaise * item.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-5 space-y-1.5">
              <div className="flex items-baseline justify-between">
                <dt>Total</dt>
                <dd className="font-display text-2xl">{formatINR(order.totalPaise)}</dd>
              </div>
              {savedPaise(order) > 0 && (
                <div className="flex justify-between text-sm text-ink-faint">
                  <dt>Taken off in the sale</dt>
                  <dd>{formatINR(savedPaise(order))}</dd>
                </div>
              )}
              {order.gstPaise > 0 && (
                <div className="flex justify-between text-sm text-ink-faint">
                  <dt>GST in it</dt>
                  <dd>{formatINR(order.gstPaise)}</dd>
                </div>
              )}
              {order.gatewayPaymentId && (
                <div className="flex justify-between gap-6 text-sm text-ink-faint">
                  <dt>Zoho payment</dt>
                  <dd className="min-w-0 break-all text-right">{order.gatewayPaymentId}</dd>
                </div>
              )}
            </dl>
          </section>

          <section>
            <h2 className={HEADING}>Your note</h2>
            <OrderNote key={order.ownerNote} id={order.id} note={order.ownerNote ?? ""} />
          </section>
        </div>

        <div className="space-y-12">
          <section>
            <h2 className={HEADING}>Send it to</h2>
            <address className="break-words not-italic leading-relaxed">
              {address.map((line, i) => (
                <span key={i} className="block">
                  {line}
                </span>
              ))}
            </address>
            <div className="mt-4">
              <CopyButton text={[...address, order.contactPhone].join("\n")} label="Copy the address" size="sm" />
            </div>
            <p className="mt-3 text-[15px]">
              <a href={`tel:+91${order.contactPhone}`} className={`block w-fit py-2 ${LINK}`}>
                {order.contactPhone}
              </a>
              <a href={`https://wa.me/91${order.contactPhone}`} target="_blank" rel="noreferrer" className={`block w-fit py-2 ${LINK}`}>
                WhatsApp
              </a>
              <a href={`mailto:${order.contactEmail}`} className={`block w-fit max-w-full break-words py-2 ${LINK}`}>
                {order.contactEmail}
              </a>
            </p>
          </section>

          {paid && (
            <section>
              <h2 className={HEADING}>On the note card</h2>
              <p className="break-words font-hand text-2xl leading-snug text-red-600">
                {orderName(order)}
                <br />
                {firstName(order.contactName)}
              </p>
            </section>
          )}

          {paid && (
            <section className="text-[15px]">
              <h2 className={HEADING}>Emails</h2>
              {emailsOn ? (
                <OrderEmails
                  id={order.id}
                  letters={[
                    { kind: "confirmation", name: "Thank you", sent: order.confirmationSentAt ? formatMoment(order.confirmationSentAt) : "" },
                    ...(order.status === "shipped" || order.status === "delivered"
                      ? [{ kind: "shipped" as const, name: "It’s on its way", sent: order.shippedSentAt ? formatMoment(order.shippedSentAt) : "" }]
                      : []),
                  ]}
                />
              ) : (
                <p className="leading-relaxed text-ink-soft">
                  Emails aren&rsquo;t set up, so {firstName(order.contactName)} hasn&rsquo;t had one.{" "}
                  <Link href="/admin" className={LINK}>
                    What to set up
                  </Link>
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
