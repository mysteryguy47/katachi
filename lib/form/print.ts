/**
 * A name's lamp as two files for the printer: the shade, exactly as it's
 * drawn on the site, and the stand that carries it and holds the light.
 *
 * Both are closed solids in millimetres, sitting on the print bed. The shade
 * is meant for "spiral vase" printing, which follows the outside of a solid
 * from foot to rim in one unbroken line.
 */
import { WALL_MM, surface, type Form } from "./form.ts";

/** The round light in Bambu's LED Lamp Kit 001: 59.5 mm across, 8.3 mm deep. */
const LIGHT = { hole: 30, grip: 0.3, deep: 8.5 };
/** Its cable is 3 mm thick and leaves through the side. */
const CABLE = { wide: 4.4, high: 4.5 };
/** The rim on the stand that the shade drops over. */
const COLLAR = { high: 3, thick: 1.2, gap: 0.3 };

type Point = readonly [x: number, y: number, z: number];

/** Triangles, three corners each, turning anticlockwise seen from outside. */
export type Solid = Point[];

const square = (solid: Solid, a: Point, b: Point, c: Point, d: Point) => solid.push(a, b, c, a, c, d);

export function shadeSolid(form: Form): Solid {
  const cols = form.pleats * 16;
  const rows = Math.ceil(form.height);
  // Seen from above, the site's angles run clockwise and a printer's don't,
  // so y is turned round. Otherwise the folds would twist the other way.
  const ring = (i: number) =>
    Array.from({ length: cols }, (_, j): Point => {
      const angle = (j / cols) * 2 * Math.PI;
      const { r } = surface(form, angle, i / rows);
      return [r * Math.cos(angle), -r * Math.sin(angle), (form.height * i) / rows];
    });

  const solid: Solid = [];
  const foot: Point = [0, 0, 0];
  const rim: Point = [0, 0, form.height];
  let below = ring(0);
  for (let j = 0; j < cols; j++) solid.push(foot, below[j], below[(j + 1) % cols]);
  for (let i = 1; i <= rows; i++) {
    const above = ring(i);
    for (let j = 0; j < cols; j++) {
      const k = (j + 1) % cols;
      square(solid, below[j], above[j], above[k], below[k]);
    }
    below = above;
  }
  for (let j = 0; j < cols; j++) solid.push(rim, below[(j + 1) % cols], below[j]);
  return solid;
}

/** The narrowest the shade gets, valley to centre, over its lowest few millimetres. */
function footRadius(form: Form, upTo: number): number {
  let narrowest = Infinity;
  for (let i = 0; i <= 8; i++) {
    for (let j = 0; j < 32; j++) {
      const angle = (j / 32) * ((2 * Math.PI) / form.pleats);
      narrowest = Math.min(narrowest, surface(form, angle, ((i / 8) * upTo) / form.height).r);
    }
  }
  return narrowest;
}

/**
 * A black disc. The light presses in from underneath, held by six small
 * ridges; the shade rests on the edge, kept in the middle by the collar.
 * Nothing in it hangs steeply enough to need supports.
 */
export function standSolid(form: Form): Solid {
  const collar = footRadius(form, COLLAR.high) - WALL_MM - COLLAR.gap;
  const window = Math.min(LIGHT.hole - 1.5, collar - COLLAR.thick - 1);
  const edge = Math.max(LIGHT.hole + 2.4, footRadius(form, 0) + 1.2);

  // The disc is cut into blocks by circles, heights and angles. A block is
  // either there or not, and every face between the two becomes surface, so
  // the result can't have a hole in it.
  const slope = LIGHT.deep + (LIGHT.hole - window);
  const top = slope + 0.8;
  const heights = [0, CABLE.high, LIGHT.deep, slope, top, top + COLLAR.high];
  const third = (from: number) => [from, from + (edge - from) / 3, from + (2 * (edge - from)) / 3, edge];
  const upper = [window, collar - COLLAR.thick, collar, edge];
  const circles = [third(LIGHT.hole), third(LIGHT.hole), third(LIGHT.hole), upper, upper, upper];
  const cols = 121;
  const there = (i: number, j: number, k: number) => {
    if (i < 0 || i > 2 || k < 0 || k > 4) return false;
    if (k === 0) return j !== 0; // the cable's way out
    return k < 4 || i === 1;
  };

  const point = (i: number, column: number, k: number): Point => {
    const j = column % cols;
    let r = circles[k][i];
    if (i === 0 && (k === 1 || k === 2) && j % 20 === 10) r -= LIGHT.grip;
    // The first block is the cable's, with sides that run straight out.
    const half = Math.asin(CABLE.wide / 2 / r);
    const angle = j === 0 ? -half : half + ((j - 1) / (cols - 1)) * (2 * Math.PI - 2 * half);
    return [r * Math.cos(angle), r * Math.sin(angle), heights[k]];
  };

  const solid: Solid = [];
  for (let k = 0; k < 5; k++) {
    for (let j = 0; j < cols; j++) {
      const next = (j + 1) % cols;
      const before = (j + cols - 1) % cols;
      for (let i = 0; i < 3; i++) {
        if (!there(i, j, k)) continue;
        const p = (di: 0 | 1, dj: 0 | 1, dk: 0 | 1) => point(i + di, j + dj, k + dk);
        if (!there(i - 1, j, k)) square(solid, p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0));
        if (!there(i + 1, j, k)) square(solid, p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1));
        if (!there(i, before, k)) square(solid, p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1));
        if (!there(i, next, k)) square(solid, p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0));
        if (!there(i, j, k - 1)) square(solid, p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), p(1, 0, 0));
        if (!there(i, j, k + 1)) square(solid, p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1));
      }
    }
  }
  return solid;
}

/** The file every slicer opens. */
export function toStl(solid: Solid): ArrayBuffer {
  const count = solid.length / 3;
  const file = new ArrayBuffer(84 + count * 50);
  const view = new DataView(file);
  "Katachi".split("").forEach((c, i) => view.setUint8(i, c.charCodeAt(0)));
  view.setUint32(80, count, true);
  for (let t = 0; t < count; t++) {
    const [a, b, c] = [solid[t * 3], solid[t * 3 + 1], solid[t * 3 + 2]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n) || 1;
    [...n.map((x) => x / length), ...a, ...b, ...c].forEach((x, i) => view.setFloat32(84 + t * 50 + i * 4, x, true));
  }
  return file;
}
