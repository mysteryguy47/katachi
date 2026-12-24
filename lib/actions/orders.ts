"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, hasDatabase } from "@/lib/db";
import { orders, orderStatusEnum, type OrderStatus } from "@/lib/db/schema";
import { getSessionUser, isAdminRequest } from "@/lib/auth/session";
import { emailsOn } from "@/lib/email/send";
import { sendAgain, sendOrderEmails, sendShippedEmail, sendTestEmail } from "@/lib/orders/emails";
import { getOrderForOwner, getUnsettled, moveOrder } from "@/lib/orders/orders";
import { settle } from "@/lib/orders/settle";
import { trackingSchema, type Tracking } from "@/lib/orders/tracking";
import { ownerEmails } from "@/lib/owners";
import { SITE } from "@/lib/site";
import { findPayment, openPayment, paymentsOpen, ZohoRefusal } from "@/lib/zoho/payments";
import { change, Refusal, type Result } from "./change";

const id = z.uuid();
const status = z.enum(orderStatusEnum.enumValues);

const parseTracking = (value: Tracking) => {
  const { success, data, error } = trackingSchema.safeParse(value);
  if (!success) throw new Refusal(error.issues[0].message);
  return data;
};

/** Moves an order along. Sending it also tells the customer, once. */
export async function moveTo(orderId: string, from: OrderStatus, to: OrderStatus, tracking?: Tracking): Promise<Result> {
  return change(async () => {
    const moved = await moveOrder(id.parse(orderId), status.parse(from), status.parse(to), tracking && parseTracking(tracking));
    if (!moved) throw new Refusal("This order has already moved on. Refresh the page to see where it is.");
    if (to === "shipped") await sendShippedEmail(orderId);
  });
}

export async function saveTracking(orderId: string, tracking: Tracking): Promise<Result> {
  return change(async () => {
    await db.update(orders).set({ ...parseTracking(tracking), updatedAt: new Date() }).where(eq(orders.id, id.parse(orderId)));
  });
}

export async function saveNote(orderId: string, note: string): Promise<Result> {
  return change(async () => {
    const ownerNote = z.string().trim().max(2000).parse(note);
    await db.update(orders).set({ ownerNote: ownerNote || null }).where(eq(orders.id, id.parse(orderId)));
  });
}

export async function sendEmailAgain(orderId: string, kind: "confirmation" | "shipped"): Promise<Result> {
  return change(async () => {
    if (!emailsOn) throw new Refusal("Emails aren’t set up yet.");
    const sent = await sendAgain(id.parse(orderId), z.enum(["confirmation", "shipped"]).parse(kind));
    if (!sent) throw new Refusal("It didn’t go out. The reason is in Vercel’s logs.");
  });
}

/** For an order that says "Not paid" when the money has in fact arrived. */
export async function askZoho(orderId: string): Promise<Result> {
  return change(async () => {
    const found = await getOrderForOwner(id.parse(orderId));
    if (!found) throw new Refusal("This order isn’t here any more.");
    const state = await settle(found.order);
    if (state === "waiting") throw new Refusal("The customer’s bank hasn’t answered yet. Try again in a few minutes.");
    if (state === "unpaid") throw new Refusal("Zoho has no payment for this order.");
    await sendOrderEmails(found.order);
  });
}

/** Catches any payment we never heard about. Runs by itself when the owner opens the admin. */
export async function findLatePayments() {
  if (!paymentsOpen || !hasDatabase || !(await isAdminRequest())) return;
  const unsettled = await getUnsettled();
  await Promise.all(
    unsettled.map(async (order) => {
      try {
        if ((await settle(order)) === "paid") await sendOrderEmails(order);
      } catch (error) {
        console.error(`Couldn't ask about ${order.orderNumber}:`, error);
      }
    }),
  );
}

/** How a test of one of the shop's connections went. */
export type Trial = { ok: true; message: string; link?: { text: string; href: string } } | { ok: false; message: string };

/** Sends everyone who runs the shop a test, and says exactly what went wrong if it fails. */
export async function sendTest(): Promise<Trial> {
  return change(async () => {
    const me = (await getSessionUser())?.email;
    const people = ownerEmails.length || !me ? ownerEmails : [me];
    if (!emailsOn || !people.length) throw new Refusal("Emails aren’t set up yet.");
    const missed = await sendTestEmail(people);
    const reached = people.filter((to) => !missed.some((one) => one.to === to)).join(" and ");
    if (missed.length) {
      throw new Refusal([reached && `Sent to ${reached}.`, ...missed.map(({ to, why }) => `It couldn’t go to ${to}. ${why}`)].filter(Boolean).join(" "));
    }
    return { message: `Sent to ${reached}. If it isn’t there in a minute, look in spam.` };
  });
}

/**
 * Opens a payment the way a customer would, and asks what became of it, which
 * needs a permission of its own. Nobody pays it, so it closes by itself.
 */
export async function tryPayment(): Promise<Trial> {
  return change(async () => {
    if (!paymentsOpen) throw new Refusal("Payments aren’t set up yet.");
    let opened: Awaited<ReturnType<typeof openPayment>> | undefined;
    try {
      opened = await openPayment({
        orderNumber: "TEST",
        amountPaise: 100,
        description: "Katachi order of 1 test",
        customer: { name: SITE.name, email: SITE.email },
        backTo: `${SITE.url}/admin`,
      });
      await findPayment(opened.id);
    } catch (error) {
      if (!(error instanceof ZohoRefusal)) throw new Refusal("We couldn’t reach Zoho just now. Try again in a minute.");
      const said = `It said: “${error.said.replace(/\.$/, "")}”.`;
      if (error.about === "keys") {
        throw new Refusal(`Zoho didn’t accept the keys. ${said} Check that the client ID, client secret and refresh token belong together.`);
      }
      throw new Refusal(
        opened
          ? `Zoho opened a payment, but won’t tell us whether it’s been paid. ${said} The refresh token may only cover opening payments, not reading them.`
          : `Zoho accepted the keys, but wouldn’t open a payment. ${said} If that’s about access, check the account ID.`,
      );
    }
    return {
      message: "It works. Zoho opened a payment and told us how it’s going, so customers can pay.",
      link: { text: "See the page they’ll pay on", href: opened.url },
    };
  });
}
