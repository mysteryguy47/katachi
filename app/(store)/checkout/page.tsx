import type { Metadata } from "next";
import { Checkout } from "@/components/checkout/checkout";
import { getSessionUser } from "@/lib/auth/session";
import { getLastDetails } from "@/lib/orders/orders";
import { paymentsOpen } from "@/lib/zoho/payments";

export const metadata: Metadata = { title: "Check out", robots: { index: false } };

export default async function CheckoutPage() {
  const user = await getSessionUser();
  const last = user?.id ? await getLastDetails(user.id) : undefined;
  return (
    <Checkout
      open={paymentsOpen}
      known={user && { fullName: user.name ?? "", email: user.email ?? "", ...last, accountEmail: user.email ?? undefined }}
    />
  );
}
