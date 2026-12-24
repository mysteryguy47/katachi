import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { orderItems, orders, type Order, type OrderItem } from "@/lib/db/schema";
import { html } from "@/lib/email/html";
import { emailsOn, sendEmail, type Email } from "@/lib/email/send";
import { cardPath, CARD_SIZE } from "@/lib/form/card";
import { cleanName } from "@/lib/form/form";
import { ownerEmails } from "@/lib/owners";
import { SITE } from "@/lib/site";
import { formatINR } from "@/lib/utils";
import { UNBOXING } from "./promises";
import { firstName, orderName, savedPaise } from "./status";

const KINDS = { confirmation: "confirmationSentAt", owner: "ownerNotifiedAt", shipped: "shippedSentAt" } as const;
type Kind = keyof typeof KINDS;

/**
 * Sends one of an order's emails, once. The time is written down before
 * sending, so two requests at the same moment can't both send it, and rubbed
 * out again if sending fails, so it can be tried later.
 */
async function once(kind: Kind, orderId: string, send: (order: Order, items: OrderItem[]) => Promise<void>) {
  const column = KINDS[kind];
  const [order] = await db
    .update(orders)
    .set({ [column]: new Date() })
    .where(and(eq(orders.id, orderId), isNull(orders[column])))
    .returning();
  if (!order) return true;
  try {
    await send(order, await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)));
    return true;
  } catch (error) {
    await db.update(orders).set({ [column]: null }).where(eq(orders.id, orderId));
    console.error(`The ${kind} email for ${orderName(order)} didn't go out:`, error);
    return false;
  }
}

/**
 * Thanks the customer and tells the owner. Safe to call as often as you like:
 * each email goes once, and a later call picks up any that failed. Returns
 * whether they've all gone.
 */
export async function sendOrderEmails({ id, status }: Order) {
  // Once we've started printing it, "thank you for your order" is old news.
  if (!emailsOn || (status !== "pending_payment" && status !== "paid")) return true;
  const sent = await Promise.all([
    once("confirmation", id, confirm),
    !ownerEmails.length || once("owner", id, tellOwners),
  ]);
  return sent.every(Boolean);
}

export async function sendShippedEmail(orderId: string) {
  return emailsOn && once("shipped", orderId, shipped);
}

/** For the owner's "Send again" button. */
export async function sendAgain(orderId: string, kind: "confirmation" | "shipped") {
  await db.update(orders).set({ [KINDS[kind]]: null }).where(eq(orders.id, orderId));
  return once(kind, orderId, kind === "confirmation" ? confirm : shipped);
}

/* ------------------------------------------------------------- the letters */

/** The private link: it opens the order without signing in. */
const orderLink = (order: Order) => `${SITE.url}/order/${order.orderNumber}?key=${order.accessKey}`;

const addressLines = (order: Order) =>
  [
    order.contactName,
    order.shippingAddressLine1,
    order.shippingAddressLine2,
    `${order.shippingCity}, ${order.shippingState} ${order.shippingPincode}`,
  ].filter((line): line is string => Boolean(line));

async function confirm(order: Order, items: OrderItem[]) {
  const name = firstName(order.contactName);
  const title = name ? `Thank you, ${name}.` : "Thank you.";
  const intro = `Your order ${orderName(order)} is confirmed. We’ll print it for you, and write again the day it leaves us.`;
  await sendEmail({
    to: order.contactEmail,
    toName: order.contactName,
    subject: `Your Katachi order ${orderName(order)}`,
    html: letter({
      preview: intro,
      picture: name,
      body: html`${heading(title)}${paragraph(intro)}${receipt(order, items)}${button("See your order", orderLink(order))}${filmIt}${small("Anything not right? Just reply to this email.")}`,
    }),
    text: [title, intro, plainReceipt(order, items), `See your order: ${orderLink(order)}`, plainFilmIt, "Anything not right? Just reply to this email."].join("\n\n"),
  });
}

async function shipped(order: Order, items: OrderItem[]) {
  const title = "It’s on its way.";
  const intro = `Your order ${orderName(order)} has left us, packed by hand.`;
  const tracking = [order.courier, order.trackingNumber].filter(Boolean).join(", ");
  await sendEmail({
    to: order.contactEmail,
    toName: order.contactName,
    subject: `Your Katachi order ${orderName(order)} is on its way`,
    html: letter({
      preview: intro,
      picture: firstName(order.contactName),
      body: html`${heading(title)}${paragraph(intro)}${tracking && paragraph(`You can follow it with ${tracking}.`)}${
        order.trackingUrl ? button("Follow it", order.trackingUrl) : button("See your order", orderLink(order))
      }${filmIt}${receipt(order, items)}`,
    }),
    text: [title, intro, tracking && `Tracking: ${tracking}`, order.trackingUrl, `Your order: ${orderLink(order)}`, plainFilmIt, plainReceipt(order, items)].filter(Boolean).join("\n\n"),
  });
}

async function tellOwners(order: Order, items: OrderItem[]) {
  const what = items.map((item) => `${item.productName} × ${item.qty}`).join(", ");
  const link = `${SITE.url}/admin/orders/${order.id}`;
  const missed = await writeToEach(ownerEmails, {
    subject: `New order ${orderName(order)}: ${what}, ${formatINR(order.totalPaise)}`,
    html: letter({
      preview: `${order.contactName}, ${order.shippingCity}`,
      body: html`${heading(`New order ${orderName(order)}`)}${paragraph(`For the note card: ${orderName(order)}, ${firstName(order.contactName)}.`)}${receipt(order, items)}${paragraph(
        html`Call <a href="tel:+91${order.contactPhone}" style="color:#193a70">${order.contactPhone}</a> or write to <a href="mailto:${order.contactEmail}" style="color:#193a70">${order.contactEmail}</a>.`,
      )}${button("Open the order", link)}`,
    }),
    text: [`New order ${orderName(order)}`, plainReceipt(order, items), `${order.contactPhone}, ${order.contactEmail}`, link].join("\n\n"),
  });
  // One of them knowing is enough. If nobody does, it's worth trying again.
  if (missed.length === ownerEmails.length) throw new Error(missed[0].why);
  for (const { to, why } of missed) console.error(`News of orders isn't reaching ${to}:`, why);
}

/**
 * Writes to each of them on their own, so one wrong address can't keep it from
 * the others. Answers with whoever it didn't reach, and why.
 */
async function writeToEach(people: string[], email: Omit<Email, "to" | "toName">) {
  const tries = await Promise.allSettled(people.map((to) => sendEmail({ ...email, to })));
  return tries.flatMap((went, i) =>
    went.status === "rejected" ? [{ to: people[i], why: went.reason instanceof Error ? went.reason.message : "It didn’t go out." }] : [],
  );
}

/** So the owners can see for themselves that email works. */
export async function sendTestEmail(people: string[]) {
  const intro = "If you’re reading this, order emails will reach your customers.";
  return writeToEach(people, {
    subject: "A test from your Katachi shop",
    html: letter({ preview: intro, picture: "Katachi", body: html`${heading("Email works.")}${paragraph(intro)}` }),
    text: `Email works.\n\n${intro}`,
  });
}

/* ------------------------------------------------- the paper they're on */
// Tables and inline styles, because that's all every email app understands.

type Html = ReturnType<typeof html>;
const SERIF = "'Playfair Display',Georgia,'Times New Roman',serif";
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const heading = (text: string) =>
  html`<h1 style="margin:0;font:400 32px/1.2 ${raw(SERIF)};color:#14233f">${text}</h1>`;
const paragraph = (text: string | Html) =>
  html`<p style="margin:16px 0 0;font:16px/1.6 ${raw(SANS)};color:#46536d">${text}</p>`;
const small = (text: string) => html`<p style="margin:20px 0 0;font:14px/1.6 ${raw(SANS)};color:#5d6880">${text}</p>`;
const button = (text: string, href: string) =>
  html`<p style="margin:28px 0 0"><a href="${href}" style="display:inline-block;padding:15px 30px;border-radius:999px;background:#193a70;font:500 16px/1.2 ${raw(SANS)};color:#f7f7f3;text-decoration:none">${text}</a></p>`;

/** For our own constants only: they contain quotes that mustn't be escaped. */
function raw(text: string) {
  return html([text] as unknown as TemplateStringsArray);
}

/** The thing people must know before they open the box, in a box of its own. */
const filmIt = html`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:32px"><tr>
    <td style="padding:22px 24px 24px;border:1px solid #b9c2d1;border-radius:6px;font:16px/1.6 ${raw(SANS)};color:#46536d"><strong style="font:400 22px/1.3 ${raw(SERIF)};color:#14233f"><span style="color:#b3223a">●</span> ${UNBOXING.title}</strong><br>${UNBOXING.how} ${UNBOXING.why}</td>
  </tr></table>`;
const plainFilmIt = `${UNBOXING.title} ${UNBOXING.how} ${UNBOXING.why}`;

const SAVED = "Saved in the sale";
const totalLabel = (order: Order) => (order.gstPaise > 0 ? "Total, including GST" : "Total");

function receipt(order: Order, items: OrderItem[]) {
  const row = (label: string, value: string, strong = false) => html`<tr>
    <td style="padding:12px 16px 12px 0;border-top:1px solid #d9d9cf;font:${strong ? 600 : 400} 16px/1.5 ${raw(SANS)};color:#14233f">${label}</td>
    <td align="right" style="padding:12px 0;border-top:1px solid #d9d9cf;font:${strong ? 600 : 400} 16px/1.5 ${raw(SANS)};color:#14233f;white-space:nowrap">${value}</td>
  </tr>`;
  return html`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;border-bottom:1px solid #d9d9cf">
    ${items.map((item) => row(`${item.productName} × ${item.qty}`, formatINR(item.unitPricePaise * item.qty)))}
    ${row("Delivery", "Free")}
    ${row(totalLabel(order), formatINR(order.totalPaise), true)}
    ${savedPaise(order) > 0 && row(SAVED, formatINR(savedPaise(order)))}
  </table>
  <p style="margin:24px 0 0;font:16px/1.6 ${raw(SANS)};color:#46536d">Going to<br>${addressLines(order).map((line, i) => html`${i > 0 && raw("<br>")}${line}`)}</p>`;
}

const plainReceipt = (order: Order, items: OrderItem[]) =>
  [
    ...items.map((item) => `${item.productName} × ${item.qty}: ${formatINR(item.unitPricePaise * item.qty)}`),
    "Delivery: Free",
    `${totalLabel(order)}: ${formatINR(order.totalPaise)}`,
    ...(savedPaise(order) > 0 ? [`${SAVED}: ${formatINR(savedPaise(order))}`] : []),
    "",
    "Going to:",
    ...addressLines(order),
  ].join("\n");

/** The sheet itself. `picture` is a name, whose lamp opens the letter. */
function letter({ preview, picture = "", body }: { preview: string; picture?: string; body: Html }) {
  const name = cleanName(picture).trim();
  return html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${SITE.name}</title></head>
<body style="margin:0;background:#f7f7f3">
<div style="display:none;max-height:0;overflow:hidden">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f7f7f3"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
${
  name &&
  html`<tr><td><img src="${SITE.url}${cardPath(name)}" width="600" alt="Light, in the form of ${name}" style="display:block;width:100%;height:auto;aspect-ratio:${CARD_SIZE.width}/${CARD_SIZE.height};border:0;border-radius:6px;background:#02040d;color:#f7f7f3;font:400 24px/1.4 ${raw(SERIF)}"></td></tr>`
}
<tr><td style="padding:36px 12px 44px">${body}</td></tr>
<tr><td align="center" bgcolor="#193a70" style="padding:28px 24px;border-radius:6px;font:15px/1.7 ${raw(SERIF)};color:#f7f7f3">With love, pride<br>and one very overworked printer,<br>the Katachi crew</td></tr>
</table></td></tr></table></body></html>`.toString();
}
