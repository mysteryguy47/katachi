import { clamp, mix, smoothstep } from "../../lib/form/math.ts";
import { LOOK_AT, LOOK_DOWN } from "../../lib/form/scene.ts";

/**
 * The scroll, as a film. Every value here is a pure function of how far the
 * visitor has scrolled, so scrolling back plays it backwards perfectly and
 * there is no state to get stuck in.
 *
 *   0  the lamp                 Light, in the form of …
 *   1  the sound                Vowels open it, consonants close it
 *   2  the line    (2 → 3)      One unbroken line, drawn 0.2 mm at a time
 *   4  the light                Switched on
 *   5  the crowd   (5 → 6)      No mould, so no two alike
 */
export type Shot = {
  /** Camera: angle round, angle up, distance (1 = whole lamp), what it looks at. */
  azimuth: number;
  elevation: number;
  distance: number;
  targetY: number;
  /** 0 = whole lamp, 1 = right up against the wall being printed. */
  close: number;
  closeDistance: number;
  closeY: number;
  /** How closely the camera follows the nozzle sideways; how still the lamp stands. */
  follow: number;
  still: number;
  /** How much of the layout's sideways shift to keep. */
  shift: number;
  /** Slides the whole picture down, to open up sky for the words. */
  lower: number;
  parallax: number;

  /** Print: how much of the lamp exists, layer step in mm, where the nozzle is. */
  print: number;
  step: number;
  nozzle: number;
  nozzleLift: number;
  nozzleShown: number;
  heat: number;
  coolAlong: number;
  coolDown: number;

  /** Light: the lamp, the studio lamp while printing, the glow in the air. */
  light: number;
  work: number;
  room: number;
  air: number;
  crowd: number;
  fog: number;
};

const TAU = Math.PI * 2;
/** Where the camera ends up, looking out over the field of lamps. */
export const CROWD_ANGLE = 0.32;

export function storyAt(t: number, narrow: boolean, low = false): Shot {
  // How present each chapter is.
  const sound = smoothstep(0.15, 0.95, t);
  const into = smoothstep(1.15, 2.0, t);           // moving in on the wall
  const back = smoothstep(3.0, 3.85, t);           // pulling out again
  const close = into * (1 - back);
  const scrub = clamp((t - 2) / 1);                // slow, real-size printing
  // The camera is up and still by 5; the lights go on spreading after that.
  const crowd = clamp((t - 4.3) / 1.6);
  const rise = smoothstep(4.12, 4.98, t);

  // The print rewinds to a third as the camera moves in, creeps while it's
  // close, then races to the top as the camera pulls away.
  const rewind = smoothstep(1.12, 1.72, t);
  const partial = 0.40 + scrub * 0.012;
  const finish = smoothstep(3.05, 3.8, t);
  const print = rewind <= 0 ? 1 : finish >= 1 ? 1 : mix(mix(1, partial, rewind), 1, finish);

  const zoom = smoothstep(2.0, 2.9, t);

  return {
    azimuth: mix(0, -0.10, sound) * (1 - rise) + rise * CROWD_ANGLE,
    elevation: mix(mix(LOOK_DOWN, 0.045, sound), 0.15, back) * (1 - rise) + rise * (narrow ? 0.30 : 0.235),
    distance: mix(mix(1, 0.94, sound), 1.0, back) * mix(1, narrow ? 3.4 : 3.7, rise),
    targetY: mix(LOOK_AT, 0.42, rise),
    close,
    closeDistance: mix(1.3, narrow ? 0.52 : 0.34, zoom),
    closeY: mix(0.05, 0.004, zoom),
    follow: mix(0.55, 0.94, zoom),
    still: smoothstep(1.1, 1.75, t) * (1 - smoothstep(3.2, 3.95, t)),
    shift: mix(1, narrow ? 0.75 : 0.9, close) * (1 - rise * 0.9),
    lower: rise * (narrow ? -0.42 : low ? -0.68 : -0.50) + close * (narrow ? -0.12 : low ? -0.34 : -0.20),
    parallax: 1 - close * 0.7,

    print,
    step: mix(mix(3.4, LAYER, smoothstep(1.5, 2.0, t)), 4.6, smoothstep(3.0, 3.2, t)),
    // Facing the camera (π/2), sliding along the wall as you scroll.
    nozzle: Math.PI / 2 + 0.20 - scrub * 0.42 - (1 - smoothstep(1.3, 2.0, t)) * TAU * 1.5 + smoothstep(3.0, 3.85, t) * TAU * 7,
    nozzleLift: smoothstep(3.72, 3.95, t) * 3 + (1 - smoothstep(1.12, 1.5, t)) * 3,
    nozzleShown: smoothstep(1.14, 1.2, t) * (1 - smoothstep(3.9, 3.96, t)),
    heat: smoothstep(1.3, 1.6, t) * (1 - smoothstep(3.7, 3.84, t)),
    coolAlong: mix(46, 9, zoom),
    coolDown: mix(3.0, 0.42, zoom),

    light: 1 - smoothstep(1.05, 1.45, t) * (1 - smoothstep(3.82, 4.12, t)),
    work: smoothstep(1.1, 1.6, t) * (1 - smoothstep(3.7, 4.0, t)) * 0.62,
    room: 1 - rise * 0.8,
    air: mix(1, 0.5, rise),
    crowd,
    fog: mix(0, 0.021, rise),
  };
}

const LAYER = 0.2;
