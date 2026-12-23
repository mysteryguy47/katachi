import type { Metadata, Viewport } from "next";
import { HomePage } from "@/components/home/home-page";
import { NIGHT } from "@/lib/site";

// Made again within the hour, so a sale that ends leaves the page too.
export const revalidate = 3600;

export const metadata: Metadata = { alternates: { canonical: "/" } };
export const viewport: Viewport = { themeColor: NIGHT };

export default function Home() {
  return <HomePage />;
}
