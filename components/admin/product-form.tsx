"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextField } from "@/components/ui/field";
import { Toggle } from "@/components/ui/toggle";
import { addProduct, updateProduct } from "@/lib/actions/products";
import type { OwnedProduct } from "@/lib/data/products";
import { newProductSchema, type ProductDraft, type ProductInput } from "@/lib/products/input";
import { SALE, salePrice } from "@/lib/sale";
import { SITE } from "@/lib/site";
import { useReady } from "@/lib/use-ready";
import { useSale } from "@/lib/use-sale";
import { formatINR } from "@/lib/utils";
import { PhotoPicker } from "./photo-picker";
import { PROBLEM, useChange } from "./use-change";

type Props = {
  /** The one being changed, or none for a new one. */
  product?: OwnedProduct;
  /** What we already know about a new one. */
  start?: Pick<ProductDraft, "name" | "tagline"> & { slug: string };
  canUpload: boolean;
};

const draftOf = (product?: OwnedProduct, start?: Props["start"]): ProductDraft => ({
  name: product?.name ?? start?.name ?? "",
  category: product?.category ?? "lamps",
  tagline: product?.tagline ?? start?.tagline ?? "",
  description: product?.description ?? "",
  // What was left empty is stored as 0, and comes back empty.
  price: product?.pricePaise ? product.pricePaise / 100 : "",
  oldPrice: product?.compareAtPaise ? product.compareAtPaise / 100 : "",
  gstRate: product?.gstRate ?? 18,
  hsnCode: product?.hsnCode ?? "9405",
  material: product?.material ?? "",
  dimensions: {
    length: product?.dimensions.length || "",
    breadth: product?.dimensions.breadth || "",
    height: product?.dimensions.height || "",
    unit: product?.dimensions.unit ?? "cm",
  },
  weight: { value: product?.weight.value || "", unit: product?.weight.unit ?? "g" },
  packagingIncludes: product?.packagingIncludes.length ? product.packagingIncludes : [{ qty: 1, item: "" }],
  isNew: product?.isNew ?? true,
  images: product && !product.isDrawn ? product.images.map(({ url, type }) => ({ url, type: type ?? "image" })) : [],
  stockQty: 0,
  isActive: true,
});

export function ProductForm({ product, start, canUpload }: Props) {
  const router = useRouter();
  const { pending, problem, run } = useChange();
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const discarded = useRef<string[]>([]);
  const form = useForm<ProductDraft, unknown, ProductInput>({ resolver: zodResolver(newProductSchema), defaultValues: draftOf(product, start) });
  const { register, control, formState: { errors, isDirty } } = form;
  const box = useFieldArray({ control, name: "packagingIncludes" });

  // Don't let a stray swipe or closed tab throw away what's been typed.
  useEffect(() => {
    if (!isDirty && !uploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, uploading]);

  const save = () => {
    // What was typed goes up as it is; the server reads it with the same rules.
    const draft = form.getValues();
    if (!product) return run(() => addProduct(draft, start?.slug), ({ id }) => router.replace(`/admin/products/${id}`));
    run(
      () => updateProduct(product.id, draft, discarded.current),
      () => {
        discarded.current = [];
        form.reset(draft);
        setSaved(true);
      },
    );
  };

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => void form.handleSubmit(save)(event)}
      onChange={() => setSaved(false)}
      className="mt-12 space-y-14"
    >
      <Part title="Photos">
        <PhotoPicker
          control={control}
          canUpload={canUpload}
          onBusy={setUploading}
          onDiscard={(url) => {
            discarded.current.push(url);
            setSaved(false);
          }}
        />
      </Part>

      <Part title="Words">
        <Field label="Name" maxLength={80} error={errors.name?.message} {...register("name")} />
        <Field label="In one line" maxLength={160} hint="Shown under the name everywhere." error={errors.tagline?.message} {...register("tagline")} />
        <TextField label="Description" rows={6} maxLength={4000} error={errors.description?.message} {...register("description")} />
        <SelectField label="What is it?" error={errors.category?.message} className="sm:max-w-60" {...register("category")}>
          <option value="lamps">A lamp</option>
          <option value="desks">Something for the desk</option>
        </SelectField>
      </Part>

      <Part title="Price">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label={SITE.gstin ? "Price in rupees, with GST" : "Price in rupees"}
            inputMode="numeric"
            placeholder="0"
            hint="Leave it empty to show it as Coming soon."
            error={errors.price?.message}
            {...register("price")}
          />
          <Field
            label="Old price, if it’s reduced"
            inputMode="numeric"
            placeholder="0"
            hint="Shown crossed out beside the price."
            error={errors.oldPrice?.message}
            {...register("oldPrice")}
          />
          {SITE.gstin && (
            <>
              <Field label="GST, %" inputMode="numeric" error={errors.gstRate?.message} {...register("gstRate")} />
              <Field label="HSN code" inputMode="numeric" hint="9405 is lamps and lighting." error={errors.hsnCode?.message} {...register("hsnCode")} />
            </>
          )}
        </div>
        <InTheSale control={control} />
      </Part>

      <Part title="Facts">
        <Field label="Material" maxLength={120} placeholder="Matte PLA" error={errors.material?.message} {...register("material")} />
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Field label="Length" inputMode="decimal" error={errors.dimensions?.length?.message} {...register("dimensions.length")} />
          <Field label="Breadth" inputMode="decimal" error={errors.dimensions?.breadth?.message} {...register("dimensions.breadth")} />
          <Field label="Height" inputMode="decimal" error={errors.dimensions?.height?.message} {...register("dimensions.height")} />
          <SelectField label="Unit" {...register("dimensions.unit")}>
            <option>cm</option>
            <option>mm</option>
            <option value="in">inches</option>
          </SelectField>
          <Field label="Weight" inputMode="decimal" error={errors.weight?.value?.message} {...register("weight.value")} />
          <SelectField label="Unit" {...register("weight.unit")}>
            <option>g</option>
            <option>kg</option>
          </SelectField>
        </div>
        <p className="text-sm text-ink-faint">Size and weight are left off the page if you don&rsquo;t fill them in.</p>
      </Part>

      <Part title="In the box">
        <ul className="space-y-3">
          {box.fields.map((row, i) => (
            <li key={row.id} className="flex items-start gap-3">
              <Field label="How many" inputMode="numeric" className="w-24 shrink-0" error={errors.packagingIncludes?.[i]?.qty?.message} {...register(`packagingIncludes.${i}.qty`)} />
              <Field label="Of what" maxLength={80} placeholder="Lamp body" className="flex-1" error={errors.packagingIncludes?.[i]?.item?.message} {...register(`packagingIncludes.${i}.item`)} />
              <button
                type="button"
                aria-label={`Remove line ${i + 1}`}
                onClick={() => box.remove(i)}
                className="mt-7.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-faint hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {box.fields.length < 20 && (
          <Button variant="outline" type="button" onClick={() => box.append({ qty: 1, item: "" })}>
            Add a line
          </Button>
        )}
      </Part>

      <Part title="In the shop">
        {!product && (
          <Field label="How many you have" inputMode="numeric" className="sm:max-w-60" error={errors.stockQty?.message} {...register("stockQty")} />
        )}
        <Toggle label="Show a New label on it" {...register("isNew")} />
        {!product && <Toggle label="Show it in the shop straight away" className="flex" {...register("isActive")} />}
      </Part>

      <div className="border-t border-line pt-8">
        <p role="alert" className={`mb-5 ${PROBLEM}`}>
          {problem || (Object.keys(errors).length > 0 && "Something above needs another look.")}
        </p>
        <div className="flex flex-wrap items-center gap-5">
          <Button type="submit" size="lg" disabled={pending || uploading}>
            {pending ? "Saving…" : uploading ? "Waiting for the photos…" : product ? "Save" : "Add it"}
          </Button>
          <p role="status" className="text-[15px] text-ink-soft">
            {saved && !pending && !problem && "Saved."}
          </p>
        </div>
      </div>
    </form>
  );
}

/** So nobody takes the sale off twice: the price they type is the usual one. */
function InTheSale({ control }: { control: Control<ProductDraft, unknown, ProductInput> }) {
  const typed = Number(useWatch({ control, name: "price" }));
  const usualPaise = Number.isInteger(typed) && typed > 0 ? typed * 100 : 0;
  if (!useSale(false)) return null;
  return (
    <p className="max-w-xl text-[15px] leading-relaxed text-ink-soft">
      Type the usual price. Until the end of {SALE.lastDay} the shop takes {SALE.percent}% off by itself
      {usualPaise > 0 ? `, so this one sells for ${formatINR(salePrice(usualPaise))}, with ${formatINR(usualPaise)} crossed out.` : "."}
    </p>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  // The fields are filled in once we're ready, over anything typed before that.
  const ready = useReady();
  return (
    <fieldset disabled={!ready} className="grid gap-x-12 gap-y-6 md:grid-cols-[10rem_1fr]">
      <legend className="float-left font-display text-2xl leading-tight max-md:mb-2">{title}</legend>
      <div className="min-w-0 space-y-5">{children}</div>
    </fieldset>
  );
}
