import { InlineScript } from "@/components/inline-script";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SALE, saleOver } from "@/lib/sale";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* A page made before the sale ended can still arrive after it. This runs
          before anything shows, and then the Christmas town stays out of it. */}
      {!saleOver() && <InlineScript html={`if(Date.now()>=${SALE.until})document.documentElement.dataset.saleOver=""`} />}
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
