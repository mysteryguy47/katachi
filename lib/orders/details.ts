import { z } from "zod";

export const STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
] as const;
export type State = (typeof STATES)[number];

/** Drops the +91, the 0, the spaces and the dashes people write numbers with. */
const tenDigits = (value: string) => value.replace(/\D/g, "").replace(/^(0|91|091|0091)(?=\d{10}$)/, "");

/** What we need to send a lamp to someone. Used by the form and by the server. */
export const detailsSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name.").max(80, "That’s too long for a label."),
  phone: z.string().transform(tenDigits).pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.")),
  email: z.string().trim().pipe(z.email("Enter a valid email address.").max(200)),
  addressLine1: z.string().trim().min(4, "Enter your address.").max(160, "That’s too long for a label."),
  addressLine2: z.string().trim().max(160, "That’s too long for a label.").optional(),
  city: z.string().trim().min(2, "Enter your town or city.").max(80, "That’s too long for a label."),
  state: z.enum(STATES, "Choose your state."),
  pincode: z.string().transform((v) => v.replace(/\s/g, "")).pipe(z.string().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code.")),
});
export type Details = z.output<typeof detailsSchema>;
export type DetailsInput = z.input<typeof detailsSchema>;

/** India Post gives each region its own first digits. Longest match wins. */
const PIN_AREAS: [State, string][] = [
  ["Delhi", "11"], ["Haryana", "12 13"], ["Punjab", "14 15"], ["Himachal Pradesh", "17"],
  ["Jammu and Kashmir", "18 19"], ["Ladakh", "194"], ["Uttar Pradesh", "20 21 22 23 24 25 26 27 28"],
  ["Uttarakhand", "248 249 263"], ["Rajasthan", "30 31 32 33 34"], ["Gujarat", "36 37 38 39"],
  ["Maharashtra", "40 41 42 43 44"], ["Goa", "403"], ["Madhya Pradesh", "45 46 47 48"], ["Chhattisgarh", "49"],
  ["Telangana", "50"], ["Andhra Pradesh", "51 52 53"], ["Karnataka", "56 57 58 59"],
  ["Tamil Nadu", "60 61 62 63 64"], ["Kerala", "67 68 69"], ["Lakshadweep", "68255"],
  ["West Bengal", "70 71 72 73 74"], ["Sikkim", "737"], ["Andaman and Nicobar Islands", "744"],
  ["Odisha", "75 76 77"], ["Assam", "78"], ["Arunachal Pradesh", "790 791 792"], ["Meghalaya", "793 794"],
  ["Manipur", "795"], ["Mizoram", "796"], ["Nagaland", "797 798"], ["Tripura", "799"],
  ["Bihar", "80 81 82 84 85"], ["Jharkhand", "814 815 816 822 825 826 827 828 829 83"],
];
/** Areas that two states share, where a guess could be wrong. */
const SHARED = ["160", "244", "246", "247", "262", "396", "605", "609"];
const BY_PREFIX = new Map(PIN_AREAS.flatMap(([state, pins]) => pins.split(" ").map((pin) => [pin, state] as const)));

/** The state a PIN code is in, when the PIN alone can say. */
export function stateForPin(pin: string): State | undefined {
  if (!/^[1-9]\d{5}$/.test(pin) || SHARED.includes(pin.slice(0, 3))) return undefined;
  for (let length = 5; length >= 2; length--) {
    const state = BY_PREFIX.get(pin.slice(0, length));
    if (state) return state;
  }
}
