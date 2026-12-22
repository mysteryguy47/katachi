"use client";

import { formPath } from "@/lib/form/card";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/** Shares a link that opens the site with this name already lit. */
export function ShareButton({
  name,
  variant = "light",
  size = "lg",
}: {
  name: string;
  variant?: "light" | "lightOutline" | "outline" | "primary";
  size?: "md" | "lg";
}) {
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const share = async () => {
    const url = window.location.origin + formPath(name);
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.share) {
      try {
        await navigator.share({ title: `${name}, as a lamp`, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(""), 2600);
  };

  return (
    <Button variant={variant} size={size} onClick={share} aria-label={copied ? undefined : `Share ${name}`}>
      <span aria-live="polite">
        {copied === "yes" ? (
          "Link copied"
        ) : copied === "no" ? (
          "Couldn’t copy"
        ) : (
          <>
            Share<span className="hidden sm:inline"> {name}</span>
          </>
        )}
      </span>
    </Button>
  );
}
