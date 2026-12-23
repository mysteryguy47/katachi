export type ProductCategory = "lamps" | "desks";
export type ProductSort = "featured" | "newest" | "price-asc" | "price-desc";

/** The most of one piece a single order can hold. */
export const MAX_QTY = 9;

/** A photo or video of a product. The first photo is its cover. */
export type ProductImage = { url: string; alt?: string; type?: "image" | "video" };

export type DimensionUnit = "mm" | "cm" | "in";
export type WeightUnit = "g" | "kg";

export type ProductDimensions = {
  length: number;
  breadth: number;
  height: number;
  unit: DimensionUnit;
};

export type ProductWeight = {
  value: number;
  unit: WeightUnit;
};

export type PackagingItem = {
  item: string;
  qty: number;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  tagline: string;
  description: string;
  /** What it costs today, with any sale taken off. 0 until it has a price. */
  pricePaise: number;
  /** What it costs when there's no sale. */
  usualPaise: number;
  /** A higher price to show crossed out beside it. */
  compareAtPaise?: number;
  hsnCode: string;
  gstRate: number;
  material: string;
  dimensions: ProductDimensions;
  weight: ProductWeight;
  packagingIncludes: PackagingItem[];
  /** How many can be ordered at once: 0 when sold out, never more than MAX_QTY. */
  available: number;
  isNew: boolean;
  images: ProductImage[];
  /** The pictures are our drawings of it, because there are no photos yet. */
  isDrawn: boolean;
};

export type CartLine = {
  productId: string;
  slug: string;
  name: string;
  /** What the shop last said it costs, and what it costs outside a sale. */
  pricePaise: number;
  usualPaise: number;
  gstRate: number;
  image?: ProductImage;
  /** What the shop last said it could send. 0 means sold out. */
  available: number;
  qty: number;
  /** What changed since it was put in, if anything did. */
  note?: string;
};
