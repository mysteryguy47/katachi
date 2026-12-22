import { z } from "zod";
import { sendOrderEmails } from "@/lib/orders/emails";
import { getOrderByPayment } from "@/lib/orders/orders";
import { settle, settleRefund } from "@/lib/orders/settle";
import { isFromZoho, paymentsOpen } from "@/lib/zoho/payments";

const id = z.coerce.string().nullish();
const message = z.object({
  event_type: z.string(),
  event_object: z.object({
    payment: z.object({ payments_session_id: id }).nullish(),
    refund: z.object({ payment_id: id }).nullish(),
  }),
});

/**
 * How long we ask Zoho to keep telling us about an order. After six hours of
 * that it writes to the owner, and after two days it stops for good.
 */
const PATIENCE = 5 * 3_600_000;

/**
 * Zoho telling us about a payment or a refund. This is what makes sure a paid
 * order is never missed, even if the shopper's phone dies on the way back.
 *
 * It only tells us where to look: we ask Zoho for the facts. The same Zoho
 * account takes payments for blackmonkey.in, so most messages may not be ours.
 *
 * Zoho sends it again until we answer that all is well, which also gives
 * emails that didn't go out another chance.
 */
export async function POST(request: Request) {
  const text = await request.text();
  if (isFromZoho(text, request.headers.get("x-zoho-webhook-signature")) === false) {
    return Response.json({ error: "Not signed by Zoho." }, { status: 401 });
  }
  if (!paymentsOpen) return Response.json({ ignored: true });
  const { data } = message.safeParse(parse(text));
  if (!data) {
    console.error("Zoho sent something we can't read:", text.slice(0, 300));
    return Response.json({ ignored: true });
  }
  const { payment, refund } = data.event_object;

  // Zoho's own pages call it both payment.succeeded and payment.success.
  if (data.event_type.startsWith("payment.succe") && payment?.payments_session_id) {
    const order = await getOrderByPayment({ opened: payment.payments_session_id });
    if (!order) return Response.json({ ignored: true });
    const paid = (await settle(order)) === "paid";
    const done = paid && (await sendOrderEmails(order));
    if (!done && Date.now() - order.createdAt.getTime() < PATIENCE) {
      const error = paid ? "The order is safe, but its emails haven’t gone out yet." : "Zoho doesn’t show it as paid yet.";
      return Response.json({ error }, { status: 503 });
    }
  }
  if (data.event_type.startsWith("refund.succe") && refund?.payment_id) {
    const order = await getOrderByPayment({ paid: refund.payment_id });
    if (order) await settleRefund(order);
  }
  return Response.json({ ok: true });
}

/** So that opening the address in a browser shows it's there. */
export const GET = () => new Response("This is where Zoho Payments writes to Katachi.");

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
