/**
 * The five lamps Katachi opens with. They're shown on the home page before
 * they're in the shop. Once one is added in the admin, what the owner calls
 * it, says about it and charges for it appears there by itself.
 */
export type FirstLamp = {
  /** Its address in the shop, which stays the same whatever the owner calls it. */
  slug: string;
  name: string;
  designer: string;
  line: string;
  /** What the switched-on picture shows, for people who can't see it. */
  alt: string;
  startsLit?: boolean;
};

export const FIRST_FIVE: FirstLamp[] = [
  {
    slug: "lotus",
    name: "Lotus",
    designer: "Magamich",
    line: "Sixty petals on ten ribs, lit from the middle.",
    alt: "A globe of overlapping cream petals glowing on a slim brass stand.",
    startsLit: true,
  },
  {
    slug: "the-wave",
    name: "The Wave",
    designer: "JANBERRY DESIGN",
    line: "A hillside of light, held in a frame.",
    alt: "A black rounded frame with a layered wave of light along its lower edge.",
  },
  {
    slug: "pebble",
    name: "Stoned",
    designer: "Ikigaiform",
    line: "A pleated shade, balanced on a pebble.",
    alt: "A tall cream shade with swirling pleats on a round pebble base, lit warm.",
  },
  {
    slug: "black-hole",
    name: "Black Hole",
    designer: "NAM_3",
    line: "A dark sphere, and light bending round it.",
    alt: "A dark sphere inside a glowing white ring and halo, on a small stand.",
    startsLit: true,
  },
  {
    slug: "pagoda",
    name: "Pagoda",
    designer: "Maxx Design",
    line: "Two roofs, and a window lit on every side.",
    alt: "A dark wooden-looking pagoda lantern with warm light in its lattice windows.",
  },
];
