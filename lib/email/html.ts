/** HTML that's already safe to put in a page. Only `html` makes these. */
class Safe {
  constructor(readonly text: string) {}
  toString() {
    return this.text;
  }
}
type Value = string | number | null | undefined | false | Safe | Value[];

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function write(value: Value): string {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof Safe) return value.text;
  if (Array.isArray(value)) return value.map(write).join("");
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Writes HTML with everything put into it escaped, so a name can't be markup. */
export const html = (parts: TemplateStringsArray, ...values: Value[]) =>
  new Safe(parts.reduce((all, part, i) => all + part + (i < values.length ? write(values[i]) : ""), ""));
