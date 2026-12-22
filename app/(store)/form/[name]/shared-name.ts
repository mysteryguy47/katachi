import { cleanName } from "@/lib/form/form";

/** The name in a shared link, tidied the same way typing is. Empty if there isn't one. */
export function sharedName(raw: string): string {
  let text = raw;
  try {
    text = decodeURIComponent(raw);
  } catch {
    // A mangled link: tidy whatever arrived.
  }
  return cleanName(text).trim();
}
