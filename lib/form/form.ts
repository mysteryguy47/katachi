/**
 * A name, as a lamp.
 *
 * Everything here is pure geometry shared by the real-time renderer, the
 * still-image renderer, the share images and the printable file, so what a
 * visitor sees is exactly what a printer would make.
 *
 *  - Radius:  each letter is a ring, as wide as the sound is open.
 *  - Pleats:  a soft first sound folds broadly, a hard one folds finely.
 *  - Twist:   how far the name travels from its first sound to its last.
 *  - Height:  longer names stand taller.
 *
 * Units are millimetres and radians. Height runs up the lamp.
 */
import { openness, place } from "./sounds.ts";

/** Knots in the radius profile. The shader reads the same table. */
export const SAMPLES = 64;

/** Printer limits: a Bambu A1 Mini prints 180 × 180 × 180 mm. */
export const LIMITS = {
  maxHeight: 172,
  maxRadius: 84,
  /** Steepest wall that prints cleanly with no supports. */
  maxOverhangDeg: 45,
} as const;

export const LAYER_MM = 0.2;
export const WALL_MM = 0.6;
export const MAX_LETTERS = 14;

const R_MIN = 30;
const R_MAX = 68;
/** Shapes the pleat: broad rounded folds, narrow valleys. */
export const FOLD = -0.16;

export type Letter = {
  char: string;
  /** 0 closed – 1 open. */
  open: number;
  /** Height of this letter's ring, 0 at the foot – 1 at the rim. */
  at: number;
};

export type Form = {
  name: string;
  letters: Letter[];
  height: number;
  pleats: number;
  twist: number;
  /** Pleat depth is `foldA * r - foldB * r²` for a radius r. */
  foldA: number;
  foldB: number;
  /** Radius knots, foot to rim. */
  radii: Float32Array;
};

// ------------------------------------------------------------------ names

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

export function graphemes(text: string): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment);
  // Older browsers: keep combining marks with the letter before them.
  return text.match(/\P{M}\p{M}*/gu) ?? [];
}

const NOT_IN_A_NAME = /[^\p{L}\p{M}'’ .-]/gu;

/** Tidy typed text into a name: letters of any script, short, no symbols. */
export function cleanName(raw: string): string {
  const text = raw
    .normalize("NFC")
    .replace(NOT_IN_A_NAME, "")
    .replace(/\s+/g, " ")
    .replace(/^[ .'’-]+/, "");
  let letters = 0;
  let out = "";
  for (const g of graphemes(text)) {
    if (/\p{L}/u.test(g)) {
      if (letters === MAX_LETTERS) break;
      letters++;
    }
    out += g;
  }
  return out;
}

export function nameLetters(name: string): string[] {
  return graphemes(name).filter((g) => /\p{L}/u.test(g));
}

// ------------------------------------------------------------------ shape

/** Natural cubic spline through (x, y): the smoothest curve through the rings. */
function spline(x: number[], y: number[]): (t: number) => number {
  const n = x.length;
  const m = new Array<number>(n).fill(0);
  const c = new Array<number>(n).fill(0);
  const d = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const h0 = x[i] - x[i - 1];
    const h1 = x[i + 1] - x[i];
    const rhs = 6 * ((y[i + 1] - y[i]) / h1 - (y[i] - y[i - 1]) / h0);
    const diag = 2 * (h0 + h1) - h0 * c[i - 1];
    c[i] = h1 / diag;
    d[i] = (rhs - h0 * d[i - 1]) / diag;
  }
  for (let i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
  return (t) => {
    let i = 0;
    while (i < n - 2 && t > x[i + 1]) i++;
    const h = x[i + 1] - x[i];
    const a = (x[i + 1] - t) / h;
    const b = (t - x[i]) / h;
    return (
      a * y[i] + b * y[i + 1] + (((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * h * h) / 6
    );
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function heightFor(letterCount: number): number {
  if (letterCount === 0) return 0;
  return Math.min(LIMITS.maxHeight, 100 + 74 * (1 - Math.exp(-(letterCount - 1) / 3)));
}

export function formFromName(name: string): Form {
  const chars = nameLetters(name);
  const n = chars.length;
  const letters = chars.map((char, i) => ({ char, open: openness(char), at: ringHeight(i, n, place(char)) }));

  if (n === 0) {
    return {
      name, letters, height: 0, pleats: 18, twist: 0, foldA: 0, foldB: 0,
      radii: new Float32Array(SAMPLES).fill(R_MIN),
    };
  }

  const height = heightFor(n);
  const rings = letters.map((l) => R_MIN + (R_MAX - R_MIN) * Math.pow(l.open, 1.05));
  const mean = rings.reduce((a, b) => a + b, 0) / n;

  // Every form gathers in at the foot and again at the rim, like a lantern.
  const foot = lerp(rings[0], R_MIN, 0.42);
  const rim = lerp(rings[n - 1], R_MIN, 0.62);
  const xs = [0, ...letters.map((l) => l.at), 1];
  const ys = [foot, ...rings, rim];

  const pleats = pleatsFor(letters[0]);
  const twist = 1.15 * (letters[n - 1].open - letters[0].open);

  // Ease the whole curve toward its average until every wall is printable.
  let squeeze = 1;
  let form = build(squeeze);
  for (let i = 0; i < 24 && steepest(form) > LIMITS.maxOverhangDeg; i++) {
    squeeze *= 0.94;
    form = build(squeeze);
  }
  return form;

  function build(k: number): Form {
    const curve = spline(xs, ys.map((y) => mean + (y - mean) * k));
    const radii = new Float32Array(SAMPLES);
    let lo = Infinity;
    let hi = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const r = Math.min(R_MAX + 2, Math.max(R_MIN - 5, curve(i / (SAMPLES - 1))));
      radii[i] = r;
      lo = Math.min(lo, r);
      hi = Math.max(hi, r);
    }
    // Like gathered cloth: deep folds where the form closes, shallow where it opens.
    const span = Math.max(hi - lo, 14);
    const atWaist = 0.2;
    const atBelly = 0.085;
    const slope = (atWaist - atBelly) / span;
    const perRadius = (2 * Math.PI) / pleats;
    return {
      name, letters, height, pleats, twist, radii,
      foldA: perRadius * (atBelly + slope * hi),
      foldB: perRadius * slope,
    };
  }
}

/** Rings share out the height evenly, leaving room for the lamp to close. */
function ringHeight(i: number, n: number, placeInMouth: number): number {
  const low = n === 1 ? 0.45 : 0.13 - 0.02 * Math.min(n, 5);
  const high = n === 1 ? 0.45 : Math.min(0.86, 0.68 + 0.03 * n);
  const step = n === 1 ? 0 : (high - low) / (n - 1);
  const nudge = i === 0 || i === n - 1 ? 0 : placeInMouth * 0.2 * step;
  return low + step * i + nudge;
}

function pleatsFor(first: Letter): number {
  return Math.round(25 - 12 * first.open);
}

// ------------------------------------------------------------ evaluation

/** Radius profile and its slope at height h (0–1): a uniform cubic B-spline. */
export function profile(form: Pick<Form, "radii">, h: number): { r: number; dr: number } {
  const { radii } = form;
  const x = Math.min(1, Math.max(0, h)) * (SAMPLES - 1);
  const k = Math.min(SAMPLES - 2, Math.floor(x));
  const f = x - k;
  const at = (i: number) => radii[Math.min(SAMPLES - 1, Math.max(0, i))];
  const a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2);
  const g = 1 - f;
  return {
    r: (a * g * g * g + b * (3 * f * f * f - 6 * f * f + 4) + c * (-3 * f * f * f + 3 * f * f + 3 * f + 1) + d * f * f * f) / 6,
    dr: ((-a * g * g + b * (3 * f * f - 4 * f) + c * (-3 * f * f + 2 * f + 1) + d * f * f) / 2) * (SAMPLES - 1),
  };
}

export type SurfacePoint = {
  r: number;
  /** ∂r/∂θ and ∂r/∂z. */
  rTheta: number;
  rZ: number;
  /** Fold phase, 0 on a crest and π in a valley. */
  phase: number;
  fold: number;
};

/** The outer surface at angle θ and height h (0–1). */
export function surface(form: Form, theta: number, h: number): SurfacePoint {
  const { r, dr } = profile(form, h);
  const fold = Math.max(0, form.foldA * r - form.foldB * r * r);
  const dFold = form.foldA - 2 * form.foldB * r;
  const phase = form.pleats * (theta + form.twist * h);
  const wave = Math.cos(phase) + FOLD * Math.cos(2 * phase);
  const dWave = -Math.sin(phase) - 2 * FOLD * Math.sin(2 * phase);
  return {
    r: r + fold * wave,
    rTheta: fold * form.pleats * dWave,
    rZ: (dr * (1 + dFold * wave) + fold * form.pleats * form.twist * dWave) / form.height,
    phase,
    fold,
  };
}

/** Steepest lean of the wall from vertical, in degrees. */
export function steepest(form: Form): number {
  let worst = 0;
  for (let i = 0; i <= 96; i++) {
    for (let j = 0; j < 16; j++) {
      const theta = (j / 16) * ((2 * Math.PI) / form.pleats);
      const s = surface(form, theta, i / 96);
      const lean = Math.abs(s.rZ) / Math.hypot(1, s.rTheta / s.r);
      worst = Math.max(worst, lean);
    }
  }
  return (Math.atan(worst) * 180) / Math.PI;
}

// ----------------------------------------------------------------- facts

export type Facts = {
  layers: number;
  /** Length of the single line that draws the whole wall, in metres. */
  lineMetres: number;
  heightMm: number;
  widthMm: number;
  grams: number;
};

export function facts(form: Form): Facts {
  const layers = Math.round(form.height / LAYER_MM);
  let perimeterSum = 0;
  let widest = 0;
  const rows = 80;
  const cols = 24;
  for (let i = 0; i < rows; i++) {
    const h = (i + 0.5) / rows;
    let arc = 0;
    for (let j = 0; j < cols; j++) {
      const theta = ((j + 0.5) / cols) * ((2 * Math.PI) / form.pleats);
      const s = surface(form, theta, h);
      arc += Math.hypot(s.r, s.rTheta);
      widest = Math.max(widest, s.r);
    }
    perimeterSum += (arc / cols) * 2 * Math.PI;
  }
  const lineMm = (perimeterSum / rows) * layers;
  return {
    layers,
    lineMetres: Math.round(lineMm / 1000),
    heightMm: Math.round(form.height),
    widthMm: Math.round(widest * 2),
    grams: Math.round(lineMm * WALL_MM * LAYER_MM * 0.00124),
  };
}
