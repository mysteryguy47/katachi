/** Facts about the shop that appear in more than one place. */
export const SITE = {
  name: "Katachi",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://katachi.blackmonkey.in",
  /** Where customers write to, and where their replies to our emails go. */
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "ignite@blackmonkey.in",
  /**
   * Who they're buying from, on Contact and Terms. Once the business is
   * registered, this should be its registered name and full address.
   */
  business: process.env.NEXT_PUBLIC_BUSINESS || "Katachi, Gurgaon, India",
  /**
   * The GST number, once there is one. Only a registered shop may charge GST,
   * so until then the site doesn't mention it and orders record none.
   */
  gstin: process.env.NEXT_PUBLIC_GSTIN || "",
} as const;

/** The paper and night of globals.css, for what a browser colours itself. */
export const PAPER = "#f7f7f3";
export const NIGHT = "#02040d";
