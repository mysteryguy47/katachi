import { graphemes } from "./form.ts";

/**
 * How wide a name will be, in ems, set in Playfair Display. Knowing before
 * it's drawn lets the server size it, and keeps "Mohammed" inside a space
 * that "Lillian" only half fills.
 */
const UPPER = [63, 62, 69, 72, 61, 57, 70, 76, 34, 33, 66, 59, 87, 71, 74, 59, 74, 65, 54, 62, 68, 63, 91, 63, 59, 59];
const LOWER = [50, 56, 49, 58, 51, 33, 53, 59, 29, 27, 55, 29, 89, 60, 55, 58, 56, 45, 45, 35, 58, 49, 77, 52, 50, 48];

export function emWidth(text: string): number {
  let width = 0;
  for (const g of graphemes(text)) {
    const base = g.normalize("NFD").charCodeAt(0);
    if (base >= 65 && base <= 90) width += UPPER[base - 65];
    else if (base >= 97 && base <= 122) width += LOWER[base - 97];
    else if (base < 65 || base === 0x2019) width += 25; // space, dot, hyphen, apostrophe
    else if (base < 0x0590) width += 72; // other European letters
    else if (base < 0x1100) width += 85; // scripts of South and West Asia
    else width += 100;
  }
  return width / 100;
}
