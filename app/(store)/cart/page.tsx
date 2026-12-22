import type { Metadata } from "next";
import { Cart } from "@/components/cart";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default function CartPage() {
  return <Cart />;
}
