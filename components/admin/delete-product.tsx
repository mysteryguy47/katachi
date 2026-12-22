"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteProduct } from "@/lib/actions/products";
import { PROBLEM, useChange } from "./use-change";

export function DeleteProduct({ id, name }: { id: string; name: string }) {
  const { pending, problem, run } = useChange();
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="py-2 text-[15px] text-red-600 underline underline-offset-4">
        Delete {name}
      </button>
    );
  }
  return (
    <div className="max-w-xl">
      <p className="leading-relaxed">
        Delete {name} and its photos for good? Past orders keep their details. To take it off the shop for a while, hide
        it instead.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button className="bg-red-600 hover:bg-red-600/90" disabled={pending} onClick={() => run(() => deleteProduct(id))}>
          {pending ? "Deleting…" : "Delete it"}
        </Button>
        <Button variant="outline" disabled={pending} onClick={() => setAsking(false)}>
          Keep it
        </Button>
      </div>
      <p role="alert" className={`mt-3 ${PROBLEM}`}>
        {problem}
      </p>
    </div>
  );
}
