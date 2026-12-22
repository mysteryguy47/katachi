"use client";

import { useState } from "react";
import Link from "next/link";
import { NeedsJavaScript } from "@/components/needs-javascript";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { useCart } from "@/lib/cart";
import type { Product } from "@/lib/types";

export function AddToCartButton({ product }: { product: Product }) {
  const { lines, addItem } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const inCart = lines.find((line) => line.productId === product.id)?.qty ?? 0;
  const room = product.available - inCart;

  if (product.available === 0) {
    return (
      <Button size="lg" disabled className="w-full">
        Sold out
      </Button>
    );
  }

  return (
    <div>
      <NeedsJavaScript />
      <div className="flex items-center gap-4">
        <Stepper value={Math.min(qty, Math.max(room, 1))} max={Math.max(room, 1)} onChange={setQty} label={`How many ${product.name}`} />
        <Button
          size="lg"
          className="flex-1"
          disabled={room <= 0}
          onClick={() => {
            addItem(product, Math.min(qty, room));
            setQty(1);
            setAdded(true);
          }}
        >
          {added && room > 0 ? "Add another" : "Add to cart"}
        </Button>
      </div>
      <p role="status" className="mt-4 min-h-6 text-[15px] text-ink-soft">
        {inCart > 0 && (
          <>
            {room > 0 ? `${inCart} in your cart. ` : `${inCart} in your cart, which is all we can send right now. `}
            <Link href="/cart" className="text-ink underline underline-offset-4 hover:text-navy-700">
              Go to your cart
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
