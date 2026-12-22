import { clamp, mix, smoothstep } from "@/lib/form/math";
import type { Layout } from "./engine";

/** How the page and the picture fit together. Shared by the live stage and the still one. */

/** The same rules as the `low` and `wide` variants in globals.css. */
const LOW = "(orientation: landscape) and (max-height: 35rem) and (min-width: 35rem)";
const WIDE = `(min-width: 64rem), ${LOW}`;

/** Are the words above the lamp, rather than beside it? */
export const isNarrow = () => !window.matchMedia(WIDE).matches;

/** How far the words move up, into the header's place, to make room for a phone's keyboard. */
const LIFT = 76;

/**
 * Stand the lamp in its slot. A phone's keyboard covers that, so while someone
 * types there, the words move up and the lamp prints between them and the keys.
 */
export function measureLayout(
  box: DOMRect,
  slot: HTMLElement,
  typing?: { words: HTMLElement; field: HTMLElement } | null,
): Layout & { lift: number } {
  const narrow = isNarrow();
  const place = slot.getBoundingClientRect();
  let top = place.top - box.top;
  let bottom = place.bottom - box.top;
  let lift = 0;
  if (typing) {
    const view = window.visualViewport;
    const seen = (view ? view.offsetTop + view.height : window.innerHeight) - box.top;
    // More than a browser's own bars ever take.
    if (narrow && box.height - seen > 160) {
      lift = LIFT;
      // They may still be on their way up, so work out where they'll stop.
      const moved = -parseFloat(getComputedStyle(typing.words).marginTop);
      top = typing.field.getBoundingClientRect().bottom - box.top + moved - lift + 10;
    }
    bottom = Math.max(top + 90, Math.min(bottom, seen - 12));
  }
  const tall = (bottom - top) / box.height;
  const wide = (place.width * (narrow ? 0.6 : 0.66) * 1.95) / (1.46 * box.height);
  return {
    shiftX: ((place.left + place.width / 2 - box.left) / box.width) * 2 - 1,
    shiftY: 1 - (top + bottom) / box.height,
    fill: clamp(Math.min(tall, wide), 0.12, 0.9),
    narrow,
    low: window.matchMedia(LOW).matches,
    lift,
  };
}

type Chapter = {
  inner: HTMLElement;
  top: number;
  hold: number;
  from: number;
  to: number;
  late: boolean;
  /** How far down the screen its words end, once it's pinned. */
  foot: number;
};

/** Reads the story off the scroll, and brings each chapter's words in and out. */
export class Chapters {
  private list: Chapter[] = [];
  private screen = 1;
  /** How far down the screen the words above the lamp reach now. None beside it do. */
  foot = 0;

  constructor(private root: HTMLElement) {}

  /** `opening`: which of the first words will end them, and how far they've still to climb. */
  measure(opening?: { last: Element; climb: number }) {
    this.screen = window.innerHeight;
    this.list = Array.from(this.root.querySelectorAll<HTMLElement>("[data-chapter]"), (el, i) => {
      const inner = el.firstElementChild as HTMLElement;
      const { last, climb } = (i === 0 && opening) || { last: el.querySelector("[data-words]"), climb: 0 };
      return {
        inner,
        top: el.offsetTop,
        hold: Math.max(0, el.offsetHeight - inner.offsetHeight),
        from: Number(el.dataset.from),
        to: Number(el.dataset.to),
        late: el.hasAttribute("data-late"),
        foot: last ? last.getBoundingClientRect().bottom - inner.getBoundingClientRect().top - climb : 0,
      };
    });
  }

  /** Where the story stands at the current scroll position. */
  read(narrow: boolean): number {
    const { list, screen } = this;
    const y = -this.root.getBoundingClientRect().top;
    let story = list[0]?.from ?? 0;
    this.foot = 0;
    list.forEach((chapter, i) => {
      const end = chapter.top + chapter.hold;
      const next = list[i + 1];
      if (y >= chapter.top) {
        story = y <= end
          ? mix(chapter.from, chapter.to, chapter.hold ? (y - chapter.top) / chapter.hold : 0)
          : next
            ? mix(chapter.to, next.from, clamp((y - end) / (next.top - end)))
            : chapter.to;
      }
      // Each chapter's words settle in as it arrives and clear before the next.
      // Where they have to rise past the lamp, they wait until they have.
      const arrive = i === 0 ? 1 : smoothstep(narrow || chapter.late ? 0.84 : 0.5, 0.99, (y - (chapter.top - screen)) / screen);
      const leave = narrow ? smoothstep(0, 0.075, (y - end) / screen) : smoothstep(0.02, 0.2, (y - end) / screen);
      const shown = Math.round(arrive * (1 - leave) * 100) / 100;
      chapter.inner.style.opacity = String(shown);
      const place = Math.max(0, chapter.top - y) + Math.min(0, end - y);
      if (narrow) this.foot = Math.max(this.foot, shown * (place + chapter.foot));
    });
    return story;
  }
}
