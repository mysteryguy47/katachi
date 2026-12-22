import { after } from "next/server";
import { sendOrderEmails } from "@/lib/orders/emails";
import { getOrder } from "@/lib/orders/orders";
import { settle } from "@/lib/orders/settle";

/**
 * Where Zoho sends a shopper when they've finished on its page. What the
 * address says about the payment isn't believed, because anyone can type one:
 * we ask Zoho, and then show them their order, or their cart to try again.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/orders/[orderNumber]/back">) {
  const { orderNumber } = await params;
  const goTo = (path: string) => new Response(null, { status: 303, headers: { Location: path } });

  const found = await getOrder(orderNumber);
  if (!found) return goTo("/checkout");
  const state = await settle(found.order).catch((error) => {
    console.error("Couldn't check a payment on the way back:", error);
    return "unknown" as const;
  });
  if (state === "paid") after(() => sendOrderEmails(found.order));

  // If Zoho says it failed and its records agree, there's no order to show.
  // Otherwise their order's page keeps asking, in case the bank is slow.
  const failed = new URL(request.url).searchParams.get("payment_session_status") === "failed";
  return goTo(failed && state === "unpaid" ? "/checkout" : `/order/${encodeURIComponent(orderNumber)}`);
}
export { GET as POST };
