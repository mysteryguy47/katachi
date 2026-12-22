import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteProduct } from "@/components/admin/delete-product";
import { ProductForm } from "@/components/admin/product-form";
import { ShownToggle } from "@/components/admin/shown-toggle";
import { StockEditor } from "@/components/admin/stock-editor";
import { requireAdmin } from "@/lib/auth/session";
import { getBlobToken } from "@/lib/blob/token";
import { getProductForOwner } from "@/lib/data/products";

export const metadata: Metadata = { title: "Product" };

const LINK = "tap text-[15px] text-ink-soft underline underline-offset-4 hover:text-ink";

export default async function EditProduct({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const product = await getProductForOwner((await params).id);
  if (!product) notFound();

  return (
    <div>
      <Link href="/admin/products" className={LINK}>
        Products
      </Link>
      <h1 className="mt-4 break-words font-display text-4xl leading-tight sm:text-5xl">{product.name}</h1>

      <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 border-y border-line py-4">
        <div className="flex items-center gap-4">
          <span className="text-[15px] text-ink-soft">In stock</span>
          <StockEditor id={product.id} name={product.name} stockQty={product.stockQty} />
        </div>
        <ShownToggle id={product.id} name={product.name} shown={product.isActive} />
        {product.isActive && (
          <Link href={`/products/${product.slug}`} className={LINK}>
            See it in the shop
          </Link>
        )}
      </div>

      <ProductForm product={product} canUpload={Boolean(getBlobToken())} />

      <div className="mt-20 border-t border-line pt-8">
        <DeleteProduct id={product.id} name={product.name} />
      </div>
    </div>
  );
}
