import { getProductsByIds, isId } from "@/lib/data/products";
import { photosOf } from "@/lib/utils";

/** Today's price and stock for what's in someone's cart: /api/cart?ids=a,b */
export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.get("ids")?.split(",").filter(isId).slice(0, 50) ?? [];
  const products = await getProductsByIds(ids);
  return Response.json(
    products.map((product) => {
      const { id, slug, name, pricePaise, usualPaise, gstRate, available } = product;
      return { productId: id, slug, name, pricePaise, usualPaise, gstRate, available, image: photosOf(product)[0] };
    }),
    { headers: { "Cache-Control": "no-store" } },
  );
}
