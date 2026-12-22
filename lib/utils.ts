import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { SITE } from "@/lib/site";
import type { Product, ProductDimensions, ProductWeight } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

/** "24 December 2026", as it is in India, wherever the server happens to be. */
export const formatDay = (date: Date) =>
  date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** "24 Dec, 4:12 pm", for the admin. */
export const formatMoment = (date: Date) =>
  date.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** A product without a price is shown, but can't be bought yet. */
export const isUpcoming = (product: Product) => product.pricePaise === 0;

/** Its pictures without the videos, which can't stand in for a picture. */
export const photosOf = (product: Pick<Product, "images">) => product.images.filter((image) => image.type !== "video");

/**
 * The GST already inside a price: ₹1,000 at 18% contains ₹152.54, not ₹180.
 * None until the shop has a GST number.
 */
export function gstIncluded(paise: number, ratePercent: number) {
  return SITE.gstin ? Math.round((paise * ratePercent) / (100 + ratePercent)) : 0;
}

export function formatDimensions(d: ProductDimensions) {
  return `${d.length} × ${d.breadth} × ${d.height} ${d.unit}`;
}

export function formatWeight(w: ProductWeight) {
  return `${w.value}\u00a0${w.unit}`;
}
