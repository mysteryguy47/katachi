import { after } from "next/server";
import { z } from "zod";
import { sendOrderEmails } from "@/lib/orders/emails";
import { getOrder } from "@/lib/orders/orders";
import { settle } from "@/lib/orders/settle";

const input = z.object({ orderNumber: z.string().max(40) });

/**
 * "Has this order been paid?" For when a phone closed the page while the
 * shopper was in their bank's app. The order number can't be guessed, and all
 * this gives away is whether it's paid.
 */
export async function POST(request: Request) {
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ state: "unpaid" }, { status: 400 });

  const found = await getOrder(body.data.orderNumber);
  if (!found) return Response.json({ state: "unpaid" }, { status: 404 });
  try {
    const state = await settle(found.order);
    if (state === "paid") after(() => sendOrderEmails(found.order));
    return Response.json({ state });
  } catch (error) {
    console.error("Couldn't check a payment:", error);
    return Response.json({ state: "unknown" }, { status: 502 });
  }
}
