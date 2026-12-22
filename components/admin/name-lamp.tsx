"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { LampPicture } from "@/components/stage/lamp-picture";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { cleanName, facts, formFromName } from "@/lib/form/form";
import { shadeSolid, standSolid, toStl } from "@/lib/form/print";

const PARTS = { shade: shadeSolid, stand: standSolid };
const EXAMPLE = "Noor";
const cm = (mm: number) => (mm / 10).toFixed(1);

/** A name's lamp beside the page's own words, and the files that print it, made here on the owner's computer. */
export function NameLamp({ children }: { children: React.ReactNode }) {
  const [typed, setTyped] = useState("");
  const name = cleanName(typed).trim();
  const form = formFromName(name);
  const ready = form.letters.length > 0;
  const { heightMm, widthMm } = facts(form);

  function download(part: keyof typeof PARTS) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([toStl(PARTS[part](form))], { type: "model/stl" }));
    link.download = `katachi-${name.toLowerCase().replace(/[^\p{L}\p{M}]+/gu, "-")}-${part}.stl`;
    link.click();
    // Safari still needs the address for a moment after the click.
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  return (
    <div className="grid items-start gap-8 md:grid-cols-2 md:gap-16">
      <div>
        {children}
        <Field
          className="mt-9"
          label="Name"
          value={typed}
          placeholder={EXAMPLE}
          autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
          hint={ready ? `${name} is ${cm(heightMm)} cm tall and ${cm(widthMm)} cm wide, without the stand.` : "Type a name."}
        />
        <div className="mt-7 flex flex-wrap gap-3">
          {(Object.keys(PARTS) as (keyof typeof PARTS)[]).map((part) => (
            <Button key={part} variant={part === "shade" ? "primary" : "outline"} disabled={!ready} onClick={() => download(part)}>
              <Download className="h-4 w-4" aria-hidden />
              {part === "shade" ? "The shade" : "The stand"}
            </Button>
          ))}
        </div>
      </div>
      <LampPicture name={ready ? name : EXAMPLE} className="aspect-[4/5] w-full" />
    </div>
  );
}
