import type { Metadata } from "next";
import { NotFoundStage } from "@/components/not-found-stage";

export const metadata: Metadata = { title: "Page not found" };

/** For a product or order that isn't there. The shop's layout is around it. */
export default function StoreNotFound() {
  return <NotFoundStage />;
}
