"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import { Price } from "@/components/price";
import { ButtonLink } from "@/components/ui/button";
import type { HomeLamp } from "@/lib/data/products";
import { onScreen } from "@/lib/on-screen";
import { SALE } from "@/lib/sale";
import { useNights } from "@/lib/use-sale";
import { cn, isUpcoming } from "@/lib/utils";
import type { InView, TownHandle } from "./controller";
import { FILES, PLACES } from "./numbers";
import { LAMPS, inPicture, reach, type Lamp, type Shape } from "./places";

const NAMES = Object.keys(LAMPS) as Lamp[];
const ALL_LIT = Object.fromEntries(NAMES.map((lamp) => [lamp, true])) as Record<Lamp, boolean>;

/** How far above or below the middle of a lamp its price tag hangs, in halves of the lamp. */
const HANGS: Record<Lamp, number> = { pagoda: -1.55, lotus: 1, moon: 0.62, wave: -0.95, stoned: 1 };

const TAKEN_OFF = "Already taken off the price. No code needed.";

/** Someone who has seen the town light up once finds it lit, until they load the site again. */
let seen = false;

/**
 * The Christmas sale, at the top of the home page: a small town made of the
 * shop's own lamps, where somebody has just come home. It takes itself down
 * when the sale ends.
 */
export function ChristmasBanner({
  whenMade, lamps, open,
}: {
  /** How many nights were left when the page was made. */
  whenMade: number;
  lamps: HomeLamp[];
  /** Whether there's anything in the shop to buy yet. */
  open: boolean;
}) {
  const nights = useNights(whenMade);
  return nights > 0 ? <Banner nights={nights} lamps={lamps} open={open} /> : null;
}

function Banner({ nights, lamps, open }: { nights: number; lamps: HomeLamp[]; open: boolean }) {
  const shape = useShape();
  /** Phones sometimes take the graphics away from a page in the background. */
  const [attempt, setAttempt] = useState(0);
  /** Each shape and each attempt has a canvas of its own. This is the one with the town on it. */
  const [drawnOn, setDrawnOn] = useState("");
  const [failed, setFailed] = useState(false);
  const [opened, setOpened] = useState(seen);
  const [paused, setPaused] = useState(false);
  const [lit, setLit] = useState(ALL_LIT);
  const [inView, setInView] = useState<InView>({ from: 0, to: 1 });
  /** The lamp whose price tag is showing. */
  const [tagged, setTagged] = useState<Lamp | null>(null);

  const sheet = `${shape}-${attempt}`;
  /** `live`: the town itself. Without it, a picture: `first` has one lamp on, `still` has them all. */
  const state = drawnOn === sheet ? "live" : failed || opened ? "still" : "first";

  const screen = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = useRef<HTMLImageElement>(null);
  const town = useRef<TownHandle | null>(null);
  const latest = useRef({ nights, lit, paused });
  const tagTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // --------------------------------------------------------------- the town

  useEffect(() => {
    const stop = new AbortController();
    const reducedMotion = prefersLessMotion();
    const quick = seen || attempt > 0 || reducedMotion;
    const again = () => setAttempt(attempt + 1);

    (async () => {
      // The picture first. Then let the page become usable before asking for the GPU.
      await first.current?.decode().catch(() => {});
      await new Promise((ready) => requestAnimationFrame(() => setTimeout(ready, 60)));
      if (!stop.signal.aborted && screen.current) await onScreen(screen.current, "50%", stop.signal);
      if (stop.signal.aborted || !screen.current || !picture.current || !canvas.current) return;
      try {
        if (savesData()) throw new Error("They'd rather save their data");
        const { mountTown } = await import("./controller");
        if (stop.signal.aborted) return;
        const mounted = await mountTown(
          { screen: screen.current, picture: picture.current, canvas: canvas.current },
          {
            place: PLACES[shape],
            files: `${FILES}/${shape}`,
            nights: latest.current.nights,
            quick,
            reducedMotion,
            onMeasure: (now) => setInView((was) => (was.from === now.from && was.to === now.to ? was : now)),
            onOpened: () => {
              seen = true;
              setOpened(true);
            },
            onLost: () => {
              setDrawnOn("");
              setFailed(true);
              if (attempt >= 2) return;
              if (document.hidden) document.addEventListener("visibilitychange", again, { once: true, signal: stop.signal });
              else again();
            },
          },
          stop.signal,
        );
        town.current = mounted;
        stop.signal.addEventListener("abort", mounted.dispose);
        const { lit, nights, paused } = latest.current;
        for (const lamp of NAMES) mounted.setLight(lamp, lit[lamp]);
        mounted.setNights(nights);
        mounted.setStill(paused || reducedMotion);
        setDrawnOn(`${shape}-${attempt}`);
        if (quick) setOpened(true);
      } catch {
        // No WebGL2, or no AVIF. The picture with everything on takes over.
        if (!stop.signal.aborted) setFailed(true);
      }
    })();

    return () => {
      stop.abort();
      town.current = null;
    };
  }, [shape, attempt]);

  useEffect(() => {
    latest.current = { nights, lit, paused };
    if (!town.current) return;
    for (const lamp of NAMES) town.current.setLight(lamp, lit[lamp]);
    town.current.setNights(nights);
    town.current.setStill(paused || prefersLessMotion());
  }, [nights, lit, paused]);

  // -------------------------------------------------------------- the lamps

  const live = state === "live" && opened;
  const shown = useMemo(() => {
    const place = PLACES[shape];
    return NAMES.flatMap((light) => {
      const lamp = lamps.find((lamp) => lamp.slug === LAMPS[light]);
      const { at, r } = place.spots[light];
      const { x, y, far } = inPicture(place, at);
      const spot = { x: (x + 1) / 2, y: (1 - y) / 2, r: (r * reach(place)[0]) / far / 2 };
      // Hidden from the shop, or off the side of a narrow screen.
      return lamp && spot.x > inView.from && spot.x < inView.to ? [{ light, lamp, ...spot }] : [];
    }).sort((a, b) => a.x - b.x);
  }, [shape, lamps, inView]);

  // Once everything is lit, each lamp that can be bought shows its price for a
  // moment: one time, and not to anyone who has asked for stillness.
  const toured = useRef(seen);
  useEffect(() => {
    if (!live || paused || toured.current || prefersLessMotion()) return;
    const buyable = shown.filter(({ lamp: { product } }) => product && !isUpcoming(product) && product.available > 0);
    let i = 0;
    const next = () => {
      toured.current = true;
      setTagged(buyable[i]?.light ?? null);
      if (i++ < buyable.length) tagTimer.current = setTimeout(next, 1800);
    };
    tagTimer.current = setTimeout(next, 900);
    return () => {
      clearTimeout(tagTimer.current);
      setTagged(null);
    };
  }, [live, paused, shown]);

  const flip = (light: Lamp) => {
    toured.current = true;
    setLit((lit) => ({ ...lit, [light]: !lit[light] }));
    setTagged(light);
    clearTimeout(tagTimer.current);
    tagTimer.current = setTimeout(() => setTagged(null), 6000);
  };
  useEffect(() => () => clearTimeout(tagTimer.current), []);

  const dark = live && shown.length > 0 && shown.every(({ light }) => !lit[light]);

  const made = "The town is made of our lamps.";
  const windows =
    nights === 1
      ? "One little window is still lit. It goes out at midnight, and the sale with it."
      : `${nights} little windows are lit, one for each night of the sale that’s left.`;

  return (
    <section aria-labelledby="sale-title" className="relative mb-18 -mt-18 bg-night text-paper in-data-sale-over:hidden">
      <div ref={screen} className="town-screen @container-[size] relative h-svh min-h-[34rem] overflow-clip across:min-h-96">
        <div ref={picture} className="town">
          <Still ref={first} name="first" />
          {state === "still" && <Still name="lit" className="town-lit" />}
          <noscript>
            <Still name="lit" />
          </noscript>
        </div>
        <canvas
          key={sheet}
          ref={canvas}
          aria-hidden
          className={cn("absolute inset-0 h-full w-full transition-opacity duration-700", state === "live" ? "opacity-100" : "opacity-0")}
        />

        {/* Shade for the words to stand on, and the snow's way into the night below it. */}
        <div aria-hidden className="town-edge pointer-events-none absolute inset-0 hidden across:block" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-b from-night/70 to-night/0 to-45% across:bg-none" />
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(ellipse_52%_80%_at_12%_36%,rgb(2_4_13/0.74),rgb(2_4_13/0.46)_45%,transparent)] across:block" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%] bg-linear-to-t from-night via-night/45 to-night/0" />

        <div className="pointer-events-none absolute inset-0">
          <div className="mx-auto flex h-full max-w-7xl flex-col justify-between px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[4.75rem] sm:px-8 across:justify-start across:pt-[clamp(5.25rem,17cqh,11rem)] across:low:pt-19">
            {/* Beside the town, nothing is wider than the headline. On a phone held
                sideways a line each, so the button is above the browser's bars. */}
            <div className="across:w-min across:min-w-[12.5rem] across:low:min-[48.5rem]:w-max">
              <p className="text-balance text-[clamp(12px,3.55cqw,13px)] leading-snug text-paper/85 across:text-[clamp(0.8125rem,1.15cqw,1.0625rem)]">
                {nights === 1 ? (
                  `The last day of the ${SALE.name}`
                ) : nights === 2 ? (
                  `The ${SALE.name} ends tomorrow, ${SALE.lastDay}`
                ) : (
                  <>
                    <span className="max-[22rem]:hidden">The </span>
                    {SALE.name}, {SALE.dates}
                  </>
                )}
              </p>
              <h2 id="sale-title" className="town-title mt-2 whitespace-nowrap font-display leading-[1.04] across:mt-[2.2cqh]">
                Flat <span className="town-number">{SALE.percent}%</span> off <br className="sm:hidden across:block" />
                everything.
              </h2>
              <p className="mt-[2.6cqh] hidden text-balance text-[clamp(0.875rem,1.15cqw,1.0625rem)] leading-relaxed text-paper/80 low:leading-snug across:block">
                {TAKEN_OFF}
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 across:mt-[4cqh] across:justify-start">
              <ButtonLink href="/products" variant="light" size="lg" className="pointer-events-auto across:low:h-11">
                {open ? "Grab the discounts now" : "See the lamps"}
              </ButtonLink>
              <button
                type="button"
                hidden={state !== "live"}
                onClick={() => setPaused((paused) => !paused)}
                aria-pressed={paused}
                aria-label="Pause the snow"
                className="pointer-events-auto -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-paper/75 transition-colors hover:bg-paper/10 hover:text-paper motion-reduce:hidden across:absolute across:bottom-5 across:right-6 across:mr-0 across:low:static"
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {live && (
          <div role="group" aria-label="The lamps in the town" className="town town-lamps pointer-events-none">
            {shown.map(({ light, lamp, x, y, r }) => (
              <div
                key={light}
                data-tagged={tagged === light || undefined}
                style={{ "--x": x, "--y": y, "--r": r, "--hangs": HANGS[light] } as CSSProperties}
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={lit[light]}
                  aria-label={`Light ${lamp.name}`}
                  onClick={() => flip(light)}
                  className="town-lamp pointer-events-auto cursor-pointer rounded-full"
                />
                <Tag lamp={lamp} below={HANGS[light] > 0} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mx-auto max-w-7xl px-6 pb-10 pt-5 text-[15px] leading-relaxed text-paper/75 sm:px-8 across:pointer-events-none across:absolute across:inset-x-0 across:bottom-0 across:pb-6 across:pt-0 across:text-sm">
        <p className="mb-3 text-paper/90 across:hidden">{TAKEN_OFF}</p>
        {/* Both in the same place, so nothing moves when the lamps come on. */}
        <div className="grid max-w-md text-balance across:max-w-[46cqw] across:items-end low:sr-only">
          <p className={cn("[grid-area:1/1]", live && "invisible")}>
            {made} <br className="hidden across:block" />
            It has a little window for every night of the sale.
          </p>
          <p className={cn("[grid-area:1/1]", !live && "invisible")}>
            <span aria-live="polite">{dark ? "Leave a light on for someone." : `${made} Each one has a switch.`}</span>{" "}
            <br className="hidden across:block" />
            {windows}
          </p>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------- parts

/** A paper price tag, which leads to the lamp in the shop. */
function Tag({ lamp, below }: { lamp: HomeLamp; below: boolean }) {
  const { product } = lamp;
  const inside = (
    <>
      <span className="text-balance font-display text-[15px]">{lamp.name}</span>
      <span className="whitespace-nowrap text-[13px]">
        {!product || isUpcoming(product) ? "Coming soon" : product.available === 0 ? "Sold out" : <Price product={product} />}
      </span>
    </>
  );
  const look =
    "flex max-w-54 flex-none flex-wrap items-baseline justify-center gap-x-2.5 rounded-[1.2rem] bg-paper px-4 py-2 text-center leading-5 text-ink shadow-[0_6px_24px_rgb(2_4_13/0.45)]";
  return (
    <div data-below={below || undefined} className="town-tag">
      {product ? (
        <Link href={`/products/${product.slug}`} className={cn(look, "pointer-events-auto")}>
          {inside}
        </Link>
      ) : (
        <span className={look}>{inside}</span>
      )}
    </div>
  );
}

/** As globals.css has it. */
const SIZES = { wide: "min(max(102vw, 149vh), 195vh)", tall: "max(102vw, 77vh)" };
const WIDTHS = { wide: [1200, 1680, 2400], tall: [900, 1350] };

/** The town as a picture: `first` has one lamp on, `lit` has them all. */
function Still({ ref, name, className }: { ref?: React.Ref<HTMLImageElement>; name: "first" | "lit"; className?: string }) {
  const sources = (which: string, shape: Shape, media: string) =>
    ["avif", "webp"].map((type) => (
      <source
        key={`${which}-${shape}-${type}`}
        media={media}
        type={`image/${type}`}
        srcSet={WIDTHS[shape].map((width) => `${FILES}/${shape}-${which}-${width}.${type} ${width}w`).join(", ")}
        sizes={SIZES[shape]}
      />
    ));
  return (
    <picture>
      {/* For someone who has asked for less movement, nothing needs to come on. */}
      {name === "first" && sources("lit", "wide", "(prefers-reduced-motion: reduce) and (min-aspect-ratio: 1/1)")}
      {name === "first" && sources("lit", "tall", "(prefers-reduced-motion: reduce)")}
      {sources(name, "wide", "(min-aspect-ratio: 1/1)")}
      {sources(name, "tall", "all")}
      <img
        ref={ref}
        src={`${FILES}/tall-${name}-900.webp`}
        alt={
          name === "first"
            ? "A toy-sized town in the snow at night, built around glowing lamps. A traveller has just arrived and kneels with open arms, as a child in a red coat and a dog run out to meet them. Someone waves from a lit window. Written in the snow: leave a light on."
            : ""
        }
        fetchPriority={name === "first" ? "high" : undefined}
        className={cn("absolute inset-0 h-full w-full", className)}
      />
    </picture>
  );
}

/** Screens wider than they're tall get the wide town, as in globals.css. */
const useShape = (): Shape =>
  useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia("(min-aspect-ratio: 1/1)");
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => (window.matchMedia("(min-aspect-ratio: 1/1)").matches ? "wide" : "tall"),
    () => "wide",
  );

const prefersLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const savesData = () => Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);
