"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CARD_FRAME, THANKS } from "@/components/brand-art";
import { Kanji } from "@/components/logo";
import { onNameRemembered, rememberedName } from "@/components/stage/remembered";

/**
 * The card that goes in every box, drawn from the artwork Katachi prints. If
 * the visitor typed a name upstairs, the note is already made out to them.
 */
export function NoteCard({ presetName = "" }: { presetName?: string }) {
  const remembered = useSyncExternalStore(onNameRemembered, rememberedName, () => "");
  const name = presetName || remembered;

  return (
    <section aria-labelledby="note-title" className="mx-auto max-w-7xl px-6 pt-28 sm:px-8 sm:pt-40">
      <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-4">
          <h2 id="note-title" className="font-display text-[clamp(2.25rem,9vw,3rem)] leading-[1.1]">
            Every box has a note in it.
          </h2>
          <p className="mt-5 max-w-md leading-relaxed text-ink-soft lg:text-lg">
            Written by hand, by whoever packed it. These are the words from our very first one, and we
            still mean them.
          </p>
          <p className="mt-6">
            <Link
              href={name ? `/contact?name=${encodeURIComponent(name)}` : "/contact"}
              // Fetching it early would tell us a name they haven't chosen to send.
              prefetch={name ? false : undefined}
              className="py-2 text-ink underline underline-offset-4 hover:text-navy-700"
            >
              {name ? `Ask us about a lamp for ${name}` : "Ask us about a lamp of your own name"}
            </Link>
          </p>
        </div>

        <figure className="@container lg:col-span-8">
          <div className="relative aspect-[418.5/297.36] rotate-[-1.2deg] overflow-hidden rounded-[0.4cqi] bg-navy-800 text-paper shadow-[0_2.5cqi_6cqi_-2.5cqi_rgba(15,38,77,0.45)]">
            <Kanji className="absolute left-[2.3%] top-[3%] w-[2.6cqi]" />
            <svg viewBox={CARD_FRAME.viewBox} className="absolute inset-0 h-full w-full text-paper" fill="currentColor" aria-hidden>
              <path d={CARD_FRAME.path} />
            </svg>
            <div className="absolute inset-x-[10%] bottom-[11%] top-[12.6%] flex flex-col text-navy-800">
              <p aria-hidden className="text-center font-display text-[4.1cqi] font-bold leading-none tracking-[0.72em] indent-[0.72em]">
                KATACHI
              </p>
              <p aria-hidden className="mt-[1.1cqi] text-center font-display text-[1.3cqi] font-bold leading-none tracking-[0.62em] indent-[0.62em]">
                .FOR YOU.
              </p>
              <blockquote className="mt-[3.4cqi] pl-[3%] font-hand text-[4.1cqi] leading-[1.45] @md:mt-[4.4cqi] @md:text-[3.4cqi] @md:font-light">
                <p className="text-[1.25em]">{name ? `${name},` : "Hello,"}</p>
                <p className="mt-[0.4cqi] max-w-[74cqi] text-red-600 @md:max-w-[66cqi]">
                  This piece was crafted with care, our hearts, and one very overworked printer.
                </p>
                <p className="mt-[0.8cqi] max-w-[74cqi] @md:max-w-[66cqi]">
                  Thank you for being part of Katachi&rsquo;s beginning.
                </p>
              </blockquote>
              <p className="mt-auto self-end text-center font-caps-light text-[1.9cqi] leading-[1.5] @md:text-[1.55cqi]">
                WITH LOVE, PRIDE &amp; ONE VERY OVERWORKED PRINTER
                <br />— The Katachi Crew
              </p>
            </div>
            <svg viewBox={THANKS.viewBox} className="absolute bottom-[3%] left-1/2 h-[1.6cqi] -translate-x-1/2" fill="currentColor" aria-hidden>
              <path d={THANKS.path} />
            </svg>
          </div>
        </figure>
      </div>
    </section>
  );
}
