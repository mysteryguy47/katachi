"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDown, Pause, Play } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cleanName, facts, formFromName, graphemes, nameLetters } from "@/lib/form/form";
import { emWidth } from "@/lib/form/width";
import { onScreen } from "@/lib/on-screen";
import { useReady } from "@/lib/use-ready";
import { cn } from "@/lib/utils";
import type { StageHandle } from "./controller";
import { ShareButton } from "./share-button";
import { StillLamp } from "./still-lamp";
import { rememberName, rememberedName } from "./remembered";

/** While nobody is typing, the lamp tries on names that all mean light. */
const LIGHTS = [
  { name: "Noor", meaning: "Noor means light, in Urdu and Arabic." },
  { name: "Akari", meaning: "Akari means light, in Japanese." },
  { name: "Lucia", meaning: "So does Lucia, from the Latin." },
  { name: "Diya", meaning: "A diya is a lamp, in Hindi." },
  { name: "Jyoti", meaning: "Jyoti is the flame inside it." },
  { name: "Kiran", meaning: "And kiran is a single ray of it." },
];

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function HomeStage({ initialName }: { initialName?: string }) {
  const [text, setText] = useState(initialName ?? LIGHTS[0].name);
  const [light, setLight] = useState(0);
  const [mine, setMine] = useState(Boolean(initialName));
  const [editing, setEditing] = useState(false);
  const [paused, setPaused] = useState(false);
  const [away, setAway] = useState(false);
  const [state, setState] = useState<"loading" | "live" | "still">("loading");
  /** Phones sometimes take the graphics away from a page in the background. */
  const [attempt, setAttempt] = useState(0);

  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const stage = useRef<StageHandle | null>(null);
  const latest = useRef(text);
  const still = useRef(paused);

  const name = cleanName(text);
  // The chapters below always have a lamp to talk about, even mid-edit.
  const [settledName, setSettledName] = useState(name);
  const shown = settledName || LIGHTS[0].name;
  const about = useMemo(() => facts(formFromName(shown)), [shown]);

  // ------------------------------------------------------------- engine

  useEffect(() => {
    let cancelled = false;
    const waiting = new AbortController();
    const again = () => setAttempt(attempt + 1);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      // Let the page paint and become usable before asking for the GPU.
      await new Promise((ready) => requestAnimationFrame(() => setTimeout(ready, 60)));
      // The Christmas town may stand above it, and has the graphics to itself
      // until it's lit, or until they set off down the page.
      if (!cancelled && root.current) await Promise.race([onScreen(root.current, "-2%", waiting.signal), wait(9000)]);
      if (cancelled || !root.current || !canvas.current || !slot.current || !words.current || !marks.current || !tags.current) return;
      // Someone who has been here before finds their own lamp waiting.
      const saved = initialName || attempt > 0 ? "" : rememberedName();
      if (saved && document.activeElement !== field.current) {
        latest.current = saved;
        setText(saved);
        setSettledName(saved);
        setMine(true);
      }
      try {
        const { mountStage } = await import("./controller");
        if (cancelled) return;
        const mounted = await mountStage(
          {
            root: root.current,
            canvas: canvas.current,
            slot: slot.current,
            words: words.current,
            marks: marks.current,
            tags: tags.current,
          },
          {
            reducedMotion,
            onReady: () => setState("live"),
            onLost: () => {
              if (attempt >= 2) setState("still");
              else if (document.hidden) document.addEventListener("visibilitychange", again, { once: true });
              else again();
            },
            onAway: setAway,
          },
        );
        if (cancelled) return mounted.dispose();
        stage.current = mounted;
        mounted.setStill(still.current);
        mounted.setName(cleanName(latest.current), reducedMotion || attempt > 0 ? "instant" : "print");
      } catch {
        // No WebGL2 here. The drawn-once lamp below takes over.
        if (!cancelled) setState("still");
      }
    })();

    return () => {
      cancelled = true;
      waiting.abort();
      document.removeEventListener("visibilitychange", again);
      stage.current?.dispose();
      stage.current = null;
    };
  }, [initialName, attempt]);

  useEffect(() => {
    latest.current = text;
    stage.current?.setName(name);
    const settle = setTimeout(() => name && setSettledName(name), 450);
    return () => clearTimeout(settle);
  }, [text, name]);

  useEffect(() => {
    still.current = paused;
    stage.current?.setStill(paused);
  }, [paused]);

  // --------------------------------------------------------------- names

  useEffect(() => {
    if (!mine || !name) return;
    const save = setTimeout(() => rememberName(name), 700);
    return () => clearTimeout(save);
  }, [mine, name]);

  // The demonstration: rub the name out, write the next one, let it glow.
  const idle = state === "live" && !mine && !editing && !paused && !away;
  useEffect(() => {
    if (!idle || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let on = true;
    (async () => {
      let i = Math.max(0, LIGHTS.findIndex((l) => l.name === latest.current));
      if (latest.current === LIGHTS[i].name) await wait(6200);
      while (on) {
        while (on && latest.current.length > 0) {
          const shorter = graphemes(latest.current).slice(0, -1).join("");
          latest.current = shorter;
          setText(shorter);
          await wait(62);
        }
        if (!on) return;
        i = (i + 1) % LIGHTS.length;
        setLight(i);
        await wait(420);
        for (const letter of graphemes(LIGHTS[i].name)) {
          if (!on) return;
          latest.current += letter;
          setText(latest.current);
          await wait(190);
        }
        await wait(6800);
      }
    })();
    return () => {
      on = false;
    };
  }, [idle]);

  useEffect(() => {
    // Someone quick is already in the field, which couldn't listen until now.
    if (document.activeElement !== field.current) return;
    field.current?.blur();
    field.current?.focus();
  }, []);

  const begin = () => {
    // Clear the way for their name; the nozzle waits over an empty table.
    if (!mine) setText("");
    setMine(true);
    field.current?.focus();
  };

  const finish = () => {
    setEditing(false);
    if (cleanName(text)) {
      setText(cleanName(text).trim());
      return;
    }
    setMine(false);
    setLight(0);
    setText(LIGHTS[0].name);
  };

  return (
    <section
      ref={root}
      data-stage={state}
      aria-label="Type a name, see it as a lamp"
      className="group/stage relative -mt-18 bg-night text-paper"
    >
      <div className="sticky top-0 mb-[-100lvh] h-lvh overflow-hidden">
        <canvas
          key={attempt}
          ref={canvas}
          aria-hidden
          className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000 group-data-[stage=live]/stage:opacity-100"
        />
        {state === "still" && <StillLamp name={shown} root={root} slot={slot} />}
        <noscript>
          <div className="absolute inset-0 bg-[url(/lamps/still-tall.webp)] bg-cover bg-center wide:bg-[url(/lamps/still-wide.webp)]" />
          <style>{"[data-needs-js]{display:none!important}"}</style>
        </noscript>
        <div
          ref={slot}
          className="absolute inset-x-0 bottom-[calc(100lvh-100svh+6.5rem)] top-[max(19rem,42svh)] touch-pan-y cursor-grab active:cursor-grabbing wide:bottom-[9vh] wide:left-[48%] wide:top-[13vh]"
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-night/85 to-transparent" />
        <div ref={marks} aria-hidden className="pointer-events-none absolute inset-0" />
        <div ref={tags} aria-hidden className="pointer-events-none absolute inset-0" />
      </div>

      <Chapter from={0} to={0} className="h-[108svh]">
        <div className="flex h-full flex-col justify-between pb-6 pt-24 wide:justify-start wide:pb-0 wide:pt-[clamp(5rem,calc(38svh-6.5rem),27svh)]">
          <div ref={words} className="pointer-events-auto transition-[margin] duration-300 ease-settle motion-reduce:transition-none wide:w-[46%]">
            <h1 className="font-display text-[clamp(1.5rem,6.4vw,2rem)] leading-tight text-paper/90 wide:text-[clamp(1.5rem,min(2.9vw,6.5svh),2.75rem)]">
              Light, in the form of
            </h1>
            <NameField
              ref={field}
              value={text}
              typing={!editing && !mine}
              onChange={(value) => {
                setText(value);
                setMine(true);
              }}
              onFocus={() => {
                setEditing(true);
                if (!mine) {
                  setText("");
                  setMine(true);
                }
              }}
              onBlur={finish}
            />
            <p
              aria-live={mine ? "polite" : "off"}
              className={cn(
                "mt-5 min-h-12 max-w-md text-[15px] leading-relaxed text-paper/75 transition-opacity wide:mt-[min(1.75rem,3.5svh)] xl:text-base",
                // The lamp needs this space while a phone's keyboard is up.
                name && "group-data-[lifted]/stage:opacity-0",
              )}
            >
              {!mine
                ? LIGHTS[light].meaning
                : name && name.trim() === shown.trim()
                  ? `${nameLetters(shown).length} letters, ${(about.heightMm / 10).toFixed(1)}\u00a0cm tall, drawn in one line ${about.lineMetres}\u00a0metres long.`
                  : name
                    ? ""
                    : "Your name, or someone you love. Any language."}
            </p>
          </div>
          <div data-needs-js className="pointer-events-auto flex items-center gap-3 wide:mt-[min(2rem,3svh)]">
            {editing && name ? (
              // Keep focus until the click lands, or the button would change under the finger.
              <Button variant="light" size="lg" onPointerDown={(e) => e.preventDefault()} onClick={() => field.current?.blur()}>
                Done
              </Button>
            ) : mine && name ? (
              <>
                <ShareButton key="share" name={name.trim()} />
                <Button
                  key="another"
                  variant="lightOutline"
                  size="lg"
                  aria-label="Try another name"
                  onClick={() => {
                    setText("");
                    field.current?.focus();
                  }}
                >
                  <span>
                    Another<span className="hidden sm:inline"> name</span>
                  </span>
                </Button>
              </>
            ) : (
              <Button key="begin" variant="light" size="lg" onClick={begin}>
                Type a name
              </Button>
            )}
          </div>
        </div>
        <div className="pointer-events-auto absolute bottom-6 right-4 flex items-center gap-1 sm:right-6 wide:right-8">
          <button
            type="button"
            data-needs-js
            hidden={state === "still"}
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            aria-label="Pause the moving lamp"
            className="flex h-11 w-11 items-center justify-center rounded-full text-paper/65 transition-colors hover:bg-paper/10 hover:text-paper"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
          <a
            href="#sound"
            aria-label="How a name becomes a lamp"
            className={cn(
              "hidden h-11 w-11 items-center justify-center rounded-full text-paper/65 transition-colors hover:bg-paper/10 hover:text-paper",
              mine && name ? "min-[390px]:flex" : "min-[360px]:flex",
            )}
          >
            <ArrowDown className="h-4 w-4" />
          </a>
        </div>
      </Chapter>

      <Chapter id="sound" from={1} to={1} className="h-[150svh]">
        <Words title="Vowels open it. Consonants close it.">
          Say {shown} slowly. Each time your mouth opens, so does the lamp.
        </Words>
      </Chapter>

      <Chapter from={2} to={3} late className="h-[270svh]">
        <Words high title={`One line, ${about.lineMetres}\u00a0metres\u00a0long.`}>
          Nothing is cut and nothing is glued. The printer draws the whole wall in a single thread
          0.2&nbsp;mm thick, about two sheets of paper, and climbs {about.layers}&nbsp;layers to the rim.
        </Words>
      </Chapter>

      <Chapter from={4} to={4} className="h-[140svh]">
        <Words title="Then, the light.">
          A warm LED goes in at the foot. Where the wall leans and folds, the light has further to
          travel, and comes out amber.
        </Words>
      </Chapter>

      <Chapter from={5} to={6} late className="h-[215svh]">
        <div className="pointer-events-auto pt-[13svh] wide:grid wide:grid-cols-2 wide:gap-16 wide:pt-[max(5.25rem,17svh)] wide:still:w-[42%] wide:still:max-w-lg wide:still:grid-cols-1 wide:still:gap-4 low:pt-[4.75rem]">
          <h2 className="font-display text-[clamp(2rem,8vw,2.75rem)] leading-[1.12] wide:text-[clamp(1.85rem,min(4.4vw,8.5svh),3.5rem)]">
            No two names alike.
          </h2>
          <div>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-paper/80 wide:mt-2 low:mt-0 low:text-sm low:leading-normal xl:text-lg xl:leading-relaxed">
              A mould makes ten thousand of the same thing. A printer doesn&rsquo;t mind starting
              over, so every lamp can be the only one.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3 low:mt-3">
              <ButtonLink href="#lamps" variant="light">
                See our lamps
              </ButtonLink>
              <ShareButton name={shown.trim()} variant="lightOutline" size="md" />
            </div>
          </div>
        </div>
      </Chapter>

    </section>
  );
}

// ------------------------------------------------------------------- parts

/**
 * One step of the story. The outer box gives it time on screen; the inner one
 * stays pinned while the camera moves behind it.
 */
function Chapter({
  id, from, to, late, className, children,
}: {
  id?: string;
  /** Where the story stands when this step is pinned, and when it lets go. */
  from: number;
  to: number;
  /** Hold the words back until the camera has come to rest. */
  late?: boolean;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div id={id} data-chapter data-from={from} data-to={to} data-late={late || undefined} className={cn("pointer-events-none relative scroll-mt-0", className)}>
      <div className="sticky top-0 h-svh">
        <div className="mx-auto h-full max-w-7xl px-6 sm:px-8">{children}</div>
      </div>
    </div>
  );
}

function Words({ title, high, children }: { title: string; high?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("flex h-full flex-col justify-start pt-[13svh]", high ? "wide:pt-[max(5.25rem,17svh)] low:pt-[4.75rem]" : "wide:justify-center wide:pt-0")}>
      <div data-words className="max-w-md wide:w-[42%] wide:max-w-lg">
        <h2 className="font-display text-[clamp(2rem,8vw,2.75rem)] leading-[1.12] wide:text-[clamp(1.85rem,min(4.4vw,8.5svh),3.5rem)]">
          {title}
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-paper/80 wide:mt-6 low:mt-3 low:text-sm low:leading-normal xl:text-lg xl:leading-relaxed">
          {children}
        </p>
      </div>
    </div>
  );
}

function NameField({
  ref, value, typing, onChange, onFocus, onBlur,
}: {
  ref: React.Ref<HTMLInputElement>;
  value: string;
  /** Show a caret while the demonstration writes. */
  typing: boolean;
  onChange: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  const id = useId();
  const ready = useReady();
  const placeholder = "your name";
  const width = Math.max(2.4, emWidth(value || placeholder)) + 0.24;

  return (
    <div className="mt-2 @container wide:mt-3">
      <label htmlFor={id} className="sr-only">
        A name to turn into a lamp
      </label>
      {/* The line is tall enough for the letters, and hangs over a little so that
          it takes no more room. In a shorter one Chrome lets the text slide, and a
          finger that lands on it moves that and not the page. */}
      <div
        className="relative inline-grid max-w-full border-b border-paper/30 font-display leading-[1.36] *:-my-[0.055em] transition-[font-size,border-color,box-shadow] duration-200 focus-within:border-glow focus-within:shadow-[0_1px_0_var(--color-glow)]"
        style={{ fontSize: `min(8.5rem, 23cqi, 24svh, ${(100 / width).toFixed(2)}cqi)` }}
      >
        <span aria-hidden className="invisible col-start-1 row-start-1 min-w-[2.4em] whitespace-pre pr-[0.12em]">
          {value || placeholder}
          {typing && <span className="stage-caret visible" />}
        </span>
        <input
          ref={ref}
          id={id}
          type="text"
          size={1}
          readOnly={!ready}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          maxLength={40}
          onChange={(event) => {
            // Leave text alone while an input method is still composing it.
            const composing = (event.nativeEvent as InputEvent).isComposing;
            onChange(composing ? event.target.value : cleanName(event.target.value));
          }}
          onCompositionEnd={(event) => onChange(cleanName(event.currentTarget.value))}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
          }}
          className="col-start-1 row-start-1 w-full min-w-0 bg-transparent p-0 caret-glow outline-none placeholder:text-paper/30"
        />
      </div>
    </div>
  );
}
