import { cleanName } from "@/lib/form/form";

/** The visitor's name stays on their own device and is never sent to us. */
const KEY = "katachi:name";

export function rememberedName(): string {
  try {
    return cleanName(localStorage.getItem(KEY) ?? "").trim();
  } catch {
    return ""; // private browsing, or storage switched off
  }
}

export function rememberName(name: string) {
  try {
    localStorage.setItem(KEY, name.trim());
    window.dispatchEvent(new Event(KEY));
  } catch {
    // nothing to do: the lamp still works, it just won't be remembered
  }
}

export function onNameRemembered(listener: () => void): () => void {
  window.addEventListener(KEY, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(KEY, listener);
    window.removeEventListener("storage", listener);
  };
}
