import { CROWD } from "@/lib/form/names";
import { Stage, type Frame } from "./engine";
import { clamp, mix, smoothstep } from "@/lib/form/math";
import { Chapters, measureLayout } from "./layout";

/**
 * Connects the page to the engine: scrolling, typing, dragging, resizing, the
 * on-screen keyboard, and the labels that are HTML rather than pixels.
 */

export type StageParts = {
  /** The whole dark section, with its `[data-chapter]` children. */
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  /** An empty box that marks where the lamp should stand. */
  slot: HTMLElement;
  /** The opening words, with the name in them. */
  words: HTMLElement;
  /** Empty, aria-hidden layers the labels are drawn into. */
  marks: HTMLElement;
  tags: HTMLElement;
};

export type StageHandle = {
  setName: (name: string, how?: "print" | "instant") => void;
  setStill: (still: boolean) => void;
  dispose: () => void;
};

const MAX_PIXELS = 5.6e6;

export async function mountStage(
  parts: StageParts,
  options: {
    reducedMotion: boolean;
    onReady: () => void;
    onLost: () => void;
    /** Whether whoever is looking has moved on from the opening words, or hasn't got there yet. */
    onAway: (away: boolean) => void;
  },
): Promise<StageHandle> {
  const { root, canvas, slot, words } = parts;
  const labels = new Labels(parts.marks, parts.tags);
  let ready = false;

  const stage = await Stage.create(canvas, {
    crowd: CROWD,
    reducedMotion: options.reducedMotion,
    onFrame: (frame) => {
      labels.draw(frame, narrow);
      if (!ready) {
        ready = true;
        options.onReady();
      }
    },
    onLost: options.onLost,
  });

  // --------------------------------------------------- layout and scroll

  const chapters = new Chapters(root);
  let onScreen = true;
  let narrow = false;
  let named = false;
  let size = "";

  const measure = () => {
    const box = canvas.getBoundingClientRect();
    if (box.width === 0) return;
    const field = document.activeElement;
    const typing = field instanceof HTMLInputElement && words.contains(field) ? { words, field } : null;
    const layout = measureLayout(box, slot, typing);
    narrow = layout.narrow;
    root.toggleAttribute("data-lifted", layout.lift > 0);
    words.style.marginTop = layout.lift ? `${-layout.lift}px` : "";
    stage.resize(box.width, box.height, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (box.width * box.height))));
    // Keep up with a changing window, but walk when only the keyboard came or went.
    const now = `${box.width}x${box.height}`;
    stage.setLayout(layout, size === now);
    size = now;
    // The line under a name makes way for its lamp while a keyboard is up.
    const last = (layout.lift > 0 && named && words.querySelector("input")) || words;
    chapters.measure({ last, climb: layout.lift + parseFloat(getComputedStyle(words).marginTop) });
    scroll();
  };

  const scroll = () => {
    const story = chapters.read(narrow);
    // With reduced motion the camera cuts between chapters instead of moving.
    stage.setStory(options.reducedMotion ? STILLS[Math.round(clamp(story, 0, 6))] : story);
    stage.setCeiling(chapters.foot);
    options.onAway(!onScreen || story > 0.35);
  };

  // --------------------------------------------------------------- input

  let grabbed: { id: number; x: number; time: number } | null = null;

  const down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    grabbed = { id: event.pointerId, x: event.clientX, time: event.timeStamp };
    slot.setPointerCapture(event.pointerId);
    stage.grab();
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "mouse") {
      stage.look((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    }
    if (!grabbed || event.pointerId !== grabbed.id) return;
    const dx = event.clientX - grabbed.x;
    stage.turn(-dx * 0.0075, (event.timeStamp - grabbed.time) / 1000);
    grabbed = { id: grabbed.id, x: event.clientX, time: event.timeStamp };
  };
  const up = (event: PointerEvent) => {
    if (!grabbed || event.pointerId !== grabbed.id) return;
    grabbed = null;
    stage.release();
  };

  // ------------------------------------------------------- run or rest

  const run = () => (onScreen && !document.hidden ? stage.start() : stage.stop());

  const observer = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    run();
    scroll();
  });
  const sizes = new ResizeObserver(measure);

  observer.observe(root);
  sizes.observe(canvas);
  sizes.observe(slot);
  sizes.observe(root);
  sizes.observe(words);
  window.addEventListener("scroll", scroll, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  slot.addEventListener("pointerdown", down);
  document.addEventListener("visibilitychange", run);
  window.visualViewport?.addEventListener("resize", measure);
  root.addEventListener("focusin", measure);
  root.addEventListener("focusout", measure);
  measure();

  return {
    setName: (name, how) => {
      stage.setName(name, how);
      if (named === Boolean(name)) return;
      named = Boolean(name);
      measure();
    },
    setStill: (still) => stage.setStill(still),
    dispose: () => {
      observer.disconnect();
      sizes.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      slot.removeEventListener("pointerdown", down);
      document.removeEventListener("visibilitychange", run);
      window.visualViewport?.removeEventListener("resize", measure);
      root.removeEventListener("focusin", measure);
      root.removeEventListener("focusout", measure);
      root.removeAttribute("data-lifted");
      words.style.marginTop = "";
      stage.dispose();
      labels.clear();
    },
  };
}

/** One settled picture for each step of the story. */
const STILLS = [0, 1, 2.35, 2.9, 4, 5.5, 6];

/**
 * How wide the lines are before they're stretched, as in globals.css. A 1px
 * line is rounded up on a 1.5x screen, and stretching stretches that too: it
 * would run a third too far, through the letter.
 */
const LINE = 100;

/** Letters beside their rings and names under the lamps, as real text. */
class Labels {
  private marks: { letter: HTMLElement; lead: HTMLElement; across: HTMLElement }[] = [];
  private tags: HTMLElement[] = [];

  constructor(private markLayer: HTMLElement, private tagLayer: HTMLElement) {}

  draw({ marks, tags, story }: Frame, narrow: boolean) {
    const sound = smoothstep(0.35, 0.9, story);
    const gone = 1 - smoothstep(1.06, 1.3, story);
    const gap = narrow ? 20 : 46;
    const column = marks.reduce((max, m) => Math.max(max, m.x), 0) + gap;
    // A long name on a small lamp: smaller letters, or none, but never a pile.
    const step = marks.reduce((min, m, i) => (i ? Math.min(min, Math.abs(m.y - marks[i - 1].y)) : min), 99);
    const fit = clamp(step / 18);
    const legible = smoothstep(0.42, 0.5, fit);

    while (this.marks.length < marks.length) {
      const [across, lead, letter] = ["across", "lead", "letter"].map((kind) => {
        const el = document.createElement("span");
        el.className = `stage-${kind}`;
        this.markLayer.append(el);
        return el;
      });
      this.marks.push({ across, lead, letter });
    }
    this.marks.forEach((el, i) => {
      const m = marks[i];
      if (!m || gone * m.shown * legible < 0.01) {
        el.letter.style.opacity = el.lead.style.opacity = el.across.style.opacity = "0";
        return;
      }
      if (el.letter.textContent !== m.char) el.letter.textContent = m.char;
      const size = fit * mix(1, 0.62 + 0.9 * m.open, sound);
      el.letter.style.transform = `translate(${column.toFixed(1)}px, ${m.y.toFixed(1)}px) translateY(-50%) scale(${size.toFixed(3)})`;
      el.letter.style.opacity = (gone * m.shown * legible * mix(0.62, 0.5 + 0.5 * m.open, sound)).toFixed(3);
      const from = m.x + 6;
      el.lead.style.transform = `translate(${from.toFixed(1)}px, ${m.y.toFixed(1)}px) scaleX(${(Math.max(0, column - from - 8) / LINE).toFixed(4)})`;
      el.lead.style.opacity = (gone * m.shown * legible * 0.34).toFixed(3);
      el.across.style.transform = `translate(${m.left.toFixed(1)}px, ${m.y.toFixed(1)}px) scaleX(${(Math.max(0, m.x - m.left) / LINE).toFixed(4)})`;
      el.across.style.opacity = (gone * m.shown * legible * sound * 0.42).toFixed(3);
    });

    while (this.tags.length < tags.length) {
      const el = document.createElement("span");
      el.className = "stage-tag";
      this.tagLayer.append(el);
      this.tags.push(el);
    }
    this.tags.forEach((el, i) => {
      const t = tags[i];
      if (!t || t.shown < 0.01) {
        if (el.style.opacity !== "0") el.style.opacity = "0";
        return;
      }
      if (el.textContent !== t.name) el.textContent = t.name;
      el.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) translateX(-50%)`;
      el.style.opacity = (t.shown * 0.8).toFixed(3);
    });
  }

  clear() {
    this.markLayer.replaceChildren();
    this.tagLayer.replaceChildren();
  }
}
