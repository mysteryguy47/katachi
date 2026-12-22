import { z } from "zod";

/** The most photos and videos one product can have. */
export const MAX_IMAGES = 10;

const words = (max: number, missing: string) =>
  z.string().trim().min(1, missing).max(max, `Please keep this under ${max} characters.`);

const number = (max: number) =>
  z.coerce.number("Please enter a number.").min(0, "This can’t be less than zero.").max(max, "That’s more than we can store.");

/** Whole rupees, because that's what the shop shows. ₹0 means "not for sale yet". */
const rupees = number(1_000_000).int("Whole rupees only, please.");

/** Everything the owner can say about a product. Used by the form and checked again by the server. */
export const productSchema = z
  .object({
    name: words(80, "Give it a name."),
    category: z.enum(["lamps", "desks"]),
    tagline: words(160, "Say what it is in one line."),
    description: words(4000, "Say a little about it."),

    price: rupees,
    oldPrice: rupees,
    gstRate: number(100).int("Whole numbers only, please."),
    hsnCode: z.string().trim().regex(/^\d{4}(\d{2}){0,2}$/, "An HSN code has 4, 6 or 8 digits."),

    material: words(120, "Say what it’s made of."),
    dimensions: z.object({
      length: number(10_000),
      breadth: number(10_000),
      height: number(10_000),
      unit: z.enum(["mm", "cm", "in"]),
    }),
    weight: z.object({ value: number(100_000), unit: z.enum(["g", "kg"]) }),
    packagingIncludes: z
      .array(z.object({ qty: number(100).int("Whole numbers only, please.").min(1, "At least 1."), item: z.string().trim().max(80) }))
      .max(20)
      .transform((rows) => rows.filter((row) => row.item)),

    isNew: z.boolean(),
    images: z.array(z.object({ url: z.url(), type: z.enum(["image", "video"]) })).max(MAX_IMAGES),
  })
  .refine(({ price, oldPrice }) => oldPrice === 0 || oldPrice > price, {
    path: ["oldPrice"],
    message: "This is what it used to cost, so it has to be more than the price.",
  });

/** What a new product also needs. Later, each is changed on its own. */
export const shelfSchema = z.object({
  stockQty: number(9999).int("Whole numbers only, please."),
  isActive: z.boolean(),
});

export const newProductSchema = productSchema.and(shelfSchema);

export type ProductDraft = z.input<typeof newProductSchema>;
export type ProductInput = z.output<typeof newProductSchema>;
