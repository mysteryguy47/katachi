import type { Metadata, Viewport } from "next";
import { NotFoundStage } from "@/components/not-found-stage";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { NIGHT } from "@/lib/site";

export const metadata: Metadata = { title: "Page not found" };
export const viewport: Viewport = { themeColor: NIGHT };

/** For addresses that match nothing at all, so there's no shop around it. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <NotFoundStage />
      </main>
      <SiteFooter />
    </>
  );
}
