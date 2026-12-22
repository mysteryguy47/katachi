import type { MetadataRoute } from "next";
import { NIGHT, PAPER, SITE } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: SITE.name,
    start_url: "/",
    display: "browser",
    background_color: PAPER,
    theme_color: NIGHT,
    icons: [192, 512].map((size) => ({ src: `/icons/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
  };
}
