import type { Metadata, Viewport } from "next";
import { NotFoundStage } from "@/components/not-found-stage";
import { NIGHT } from "@/lib/site";

export const metadata: Metadata = { title: "Page not found" };
export const viewport: Viewport = { themeColor: NIGHT };

/** For a product or order that isn't there. The shop's layout is around it. */
export default function StoreNotFound() {
  return <NotFoundStage />;
}
