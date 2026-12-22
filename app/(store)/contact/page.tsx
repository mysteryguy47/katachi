import type { Metadata } from "next";
import { CopyButton } from "@/components/copy-button";
import { LampPicture } from "@/components/stage/lamp-picture";
import { ButtonLink } from "@/components/ui/button";
import { formPath } from "@/lib/form/card";
import { cleanName, facts, formFromName } from "@/lib/form/form";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Contact",
  description: "Write to Katachi about an order, a custom piece, or a lamp in the form of a name.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const asked = [(await searchParams).name].flat()[0] ?? "";
  // Someone who arrives from their own lamp finds it here, and in the email.
  const name = cleanName(asked).trim();
  const about = name ? facts(formFromName(name)) : null;

  const subject = name ? `A lamp for ${name}` : "Hello, Katachi";
  const body = name
    ? `Hello,\n\nI'd like to ask about a lamp in the form of ${name}.\n${SITE.url}${formPath(name)}\n\n`
    : "";
  const mail = `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}${body && `&body=${encodeURIComponent(body)}`}`;

  return (
    <div className={cn("mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16", name && "grid items-center gap-14 lg:grid-cols-12 lg:gap-16")}>
      <div className="lg:col-span-7">
        <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">
          {name ? `A lamp for ${name}.` : "Write to us."}
        </h1>
        <p className="mt-7 max-w-lg text-lg leading-relaxed text-ink-soft">
          {name
            ? "Tell us who it’s for and when you’d need it. One of us will write back within a couple of days."
            : "About an order, a custom piece, or buying for a business. One of us will write back within a couple of days."}
        </p>
        <p className="mt-10 break-words font-display text-[clamp(1.25rem,5.6vw,2rem)] leading-tight">{SITE.email}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href={mail} size="lg">
            Write an email
          </ButtonLink>
          <CopyButton text={SITE.email} label="Copy the address" />
        </div>
        <p className="mt-10 max-w-md text-[15px] leading-relaxed text-ink-faint">{SITE.business}</p>
      </div>
      {about && (
        <figure className="lg:col-span-5">
          <LampPicture name={name} className="aspect-[4/5] w-full" />
          <figcaption className="mt-4 text-sm text-ink-faint">
            {name}, {(about.heightMm / 10).toFixed(1)}&nbsp;cm tall, drawn in one line {about.lineMetres}&nbsp;metres long.
          </figcaption>
        </figure>
      )}
    </div>
  );
}
