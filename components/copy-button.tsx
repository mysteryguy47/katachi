"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function CopyButton({ text, label, size = "lg" }: { text: string; label: string; size?: "sm" | "lg" }) {
  const [state, setState] = useState<"" | "yes" | "no">("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("yes");
    } catch {
      setState("no");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(""), 2600);
  };

  return (
    <Button variant="outline" size={size} onClick={copy}>
      <span aria-live="polite">{state === "yes" ? "Copied" : state === "no" ? "Couldn’t copy" : label}</span>
    </Button>
  );
}
