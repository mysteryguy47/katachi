import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { hasDatabase } from "@/lib/db";
import { detailsSchema } from "@/lib/orders/details";
import { placeOrder } from "@/lib/orders/orders";
import { isSameOrigin } from "@/lib/same-origin";
import { MAX_QTY } from "@/lib/types";
import { paymentsOpen } from "@/lib/zoho/payments";

const input = z.object({
  details: detailsSchema,
  totalPaise: z.number().int(),
  lines: z
    .array(z.object({ productId: z.uuid(), qty: z.number().int().min(1).max(MAX_QTY) }))
    .min(1)
    .max(50)
    .refine((lines) => new Set(lines.map((l) => l.productId)).size === lines.length),
});

/** Places an order and says where to go to pay for it. Nothing is charged here. */
export async function POST(request: Request) {
  if (!paymentsOpen || !hasDatabase) return Response.json({ error: "We can’t take payments just yet." }, { status: 503 });
  if (!isSameOrigin(request)) return Response.json({ error: "Not allowed." }, { status: 403 });

  const user = await getSessionUser();
  if (!user?.id) return Response.json({ error: "Please sign in again to place your order." }, { status: 401 });

  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Please check your details and try again." }, { status: 400 });

  try {
    const { details, lines, totalPaise } = body.data;
    const order = await placeOrder({
      userId: user.id,
      details,
      wanted: lines,
      shownTotalPaise: totalPaise,
      origin: new URL(request.url).origin,
    });
    if (order.problem === "changed") {
      return Response.json({ error: "Something in your cart has changed. Please look it over before you pay." }, { status: 409 });
    }
    if (order.problem === "busy") {
      return Response.json({ error: "That’s a lot of tries in a row. Please wait ten minutes and try again." }, { status: 429 });
    }
    return Response.json(order);
  } catch (error) {
    console.error("Couldn't place an order:", error);
    return Response.json({ error: "We couldn’t start the payment, and nothing was charged. Please try again in a minute." }, { status: 502 });
  }
}
