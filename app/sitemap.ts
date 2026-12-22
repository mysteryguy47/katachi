import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/data/products";
import { SITE } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/products", "/about", "/contact", "/shipping", "/care", "/terms", "/privacy"];
  const products = await getProducts();
  return [...pages, ...products.map((p) => `/products/${p.slug}`)].map((path) => ({ url: SITE.url + path }));
}
