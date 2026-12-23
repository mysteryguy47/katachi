import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/auth/session";
import { getBlobToken } from "@/lib/blob/token";
import { FIRST_FIVE } from "@/lib/data/first-five";

export const metadata: Metadata = { title: "Add a product" };

export default async function NewProduct({ searchParams }: PageProps<"/admin/products/new">) {
  await requireAdmin();
  const { start } = await searchParams;
  const lamp = FIRST_FIVE.find((lamp) => lamp.slug === start);
  return (
    <div>
      <Link href="/admin/products" className="tap text-[15px] text-ink-soft underline underline-offset-4 hover:text-ink">
        Products
      </Link>
      <h1 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">{lamp ? `Add ${lamp.name}` : "Add a product"}</h1>
      <ProductForm key={lamp?.slug} start={lamp && { slug: lamp.slug, name: lamp.name, tagline: lamp.line }} canUpload={Boolean(getBlobToken())} />
    </div>
  );
}
