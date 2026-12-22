/**
 * How open each sound is, from 0 (lips or tongue fully closed) to 1 (mouth
 * wide open). This is the sonority scale linguists use to describe syllables:
 * open vowels, close vowels, glides, liquids, nasals, fricatives, stops.
 *
 * It is what turns a name into a form: vowels open the lamp, consonants
 * close it, in the order you say them.
 */

const LATIN: Record<string, number> = {
  a: 1, o: 0.9, e: 0.8, u: 0.7, i: 0.64,
  y: 0.56, w: 0.5,
  l: 0.42, r: 0.4,
  h: 0.36, n: 0.32, m: 0.28,
  v: 0.24, z: 0.22, j: 0.2, s: 0.18, f: 0.16, x: 0.14,
  d: 0.12, b: 0.1, g: 0.08, c: 0.06, t: 0.045, q: 0.03, k: 0.015, p: 0,
};

/**
 * Where in the mouth a sound is made: −1 at the lips, 1 at the back of the
 * throat. It nudges the letter's ring down or up, so names that differ by one
 * neighbouring sound (Bina, Dina) still look like different lamps.
 */
const LATIN_PLACE: Record<string, number> = {
  p: -1, b: -1, m: -1, f: -0.8, v: -0.8, w: -0.7,
  t: -0.3, d: -0.3, n: -0.3, s: -0.2, z: -0.2, l: -0.1, r: 0, x: 0.1,
  c: 0.3, j: 0.35, y: 0.4,
  g: 0.9, k: 1, q: 1, h: 0.8,
  i: -0.35, e: -0.2, a: 0, o: 0.3, u: 0.45,
};

/**
 * The nine major Indic blocks (Devanagari, Bengali, Gurmukhi, Gujarati, Odia,
 * Tamil, Telugu, Kannada, Malayalam) share one layout, so a letter's offset
 * inside its block says which sound it is, whichever script it's written in.
 */
const INDIC_START = 0x0900;
const INDIC_END = 0x0d7f;

function indicVowel(offset: number): number | null {
  // Independent vowels 0x05–0x14 and their matching vowel signs 0x3e–0x4c.
  if (offset === 0x05) return 0.92; // a
  if (offset === 0x06 || offset === 0x3e) return 1; // aa
  if (offset === 0x07 || offset === 0x3f) return 0.64; // i
  if (offset === 0x08 || offset === 0x40) return 0.66; // ii
  if (offset === 0x09 || offset === 0x41) return 0.7; // u
  if (offset === 0x0a || offset === 0x42) return 0.72; // uu
  if (offset === 0x0b || offset === 0x43) return 0.5; // vocalic r
  if (offset >= 0x0d && offset <= 0x10) return 0.8; // e, ai
  if (offset >= 0x45 && offset <= 0x48) return 0.8;
  if (offset >= 0x11 && offset <= 0x14) return 0.9; // o, au
  if (offset >= 0x49 && offset <= 0x4c) return 0.9;
  return null;
}

function indicConsonant(offset: number): number | null {
  if (offset < 0x15 || offset > 0x39) return null;
  if ([0x19, 0x1e, 0x23, 0x28, 0x29, 0x2e].includes(offset)) return 0.3; // nasals
  if (offset === 0x2f) return 0.56; // ya
  if (offset === 0x30 || offset === 0x31) return 0.4; // ra
  if (offset >= 0x32 && offset <= 0x34) return 0.42; // la
  if (offset === 0x35) return 0.36; // va
  if (offset >= 0x36 && offset <= 0x38) return 0.18; // sha, ssa, sa
  if (offset === 0x39) return 0.36; // ha
  return 0.02 + (offset - 0x15) * 0.004; // stops, each its own
}

const VIRAMA_OFFSET = 0x4d;

/** Openness of one written character (a letter plus any marks on it). */
export function openness(grapheme: string): number {
  const cp = grapheme.codePointAt(0) ?? 0;

  if (cp >= INDIC_START && cp <= INDIC_END) {
    let vowel: number | null = null;
    let consonant: number | null = null;
    let silenced = false;
    for (const char of grapheme) {
      const code = char.codePointAt(0) ?? 0;
      if (code < INDIC_START || code > INDIC_END) continue;
      const offset = code & 0x7f;
      if (offset === VIRAMA_OFFSET) silenced = true;
      vowel = indicVowel(offset) ?? vowel;
      consonant = consonant ?? indicConsonant(offset);
    }
    // A bare Indic consonant carries an inherent "a" unless it's silenced.
    if (consonant === null) return vowel ?? 0.5;
    if (vowel === null) return silenced ? consonant : 0.35 * consonant + 0.65 * 0.92;
    return 0.35 * consonant + 0.65 * vowel;
  }

  const base = grapheme
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  const known = LATIN[base[0]];
  if (known !== undefined) return known;

  // Any other alphabet: no phonetics, but still one letter, one fixed ring.
  return 0.08 + 0.88 * unit(hash(grapheme));
}

/** Where the sound is made, −1 lips … 1 throat. */
export function place(grapheme: string): number {
  const cp = grapheme.codePointAt(0) ?? 0;
  if (cp >= INDIC_START && cp <= INDIC_END) {
    const offset = cp & 0x7f;
    if (offset >= 0x15 && offset <= 0x19) return 0.95; // ka row
    if (offset >= 0x1a && offset <= 0x1e) return 0.35; // cha row
    if (offset >= 0x1f && offset <= 0x23) return 0; // retroflex ta row
    if (offset >= 0x24 && offset <= 0x29) return -0.3; // dental ta row
    if (offset >= 0x2a && offset <= 0x2e) return -1; // pa row
    if (offset === 0x35) return -0.7; // va
    if (offset === 0x39) return 0.8; // ha
    return 0;
  }
  const base = grapheme.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return LATIN_PLACE[base[0]] ?? 2 * unit(hash(`${grapheme}·`)) - 1;
}

/** Small, stable string hash (FNV-1a). Same name, same lamp, everywhere. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Hash to a number in [0, 1). */
export function unit(h: number): number {
  let x = h;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
