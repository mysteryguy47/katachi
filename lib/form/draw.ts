/**
 * One still picture of a lit lamp, worked out with nothing but arithmetic:
 * for share images on the server, and for browsers that can't run the live
 * stage. Same geometry, same camera and same light as the shaders.
 */
import { FOLD, SAMPLES, profile, type Form } from "./form.ts";
import { lookAt, multiply, perspective, smoothstep, mix, type Vec3 } from "./math.ts";
import { FOV, LIFT, LOOK_AT, LOOK_DOWN, MM, NIGHT, SOURCES, WARM, distanceFor } from "./scene.ts";
import { hash, unit } from "./sounds.ts";

export type View = {
  width: number;
  height: number;
  /** Where the lamp stands, in half-screen units from the centre. */
  shiftX: number;
  shiftY: number;
  /** How much of the height a full-size lamp fills. */
  fill: number;
  /** Leave out the room, for a lamp on a transparent background. */
  cutout?: boolean;
};

/** Turned a little, so a pleat never lands dead centre. */
const SPIN = 0.35;
/** The lamp is worked out at twice the size and averaged down. */
const SS = 2;

type Picture = Uint8ClampedArray<ArrayBuffer>;

/** The whole picture, in one go. */
export function drawLamp(form: Form, view: View): Picture {
  const rows = drawRows(form, view);
  for (;;) {
    const { done, value } = rows.next();
    if (done) return value;
  }
}

/** The same picture a row at a time, so a page can stay awake while it's drawn. */
export function* drawRows(form: Form, view: View): Generator<undefined, Picture> {
  const { width, height, shiftX, shiftY } = view;
  const out = new Uint8ClampedArray(width * height * 4);
  const distance = distanceFor(view.fill);
  const eye: Vec3 = [0, LOOK_AT + Math.sin(LOOK_DOWN) * distance, Math.cos(LOOK_DOWN) * distance];
  const camera = multiply(
    perspective(FOV, width / height, distance * 0.12, 60, shiftX, shiftY),
    lookAt(eye, [0, LOOK_AT, 0]),
  );

  if (!view.cutout) {
    const row = roomRows();
    for (let y = 0; y < height; y++) {
      row(y);
      yield;
    }
  }
  if (form.letters.length > 0) yield* drawWall();
  return out;

  // ------------------------------------------------- the room and the table

  function roomRows() {
    const tall = form.height * MM;
    const foot = profile(form, 0).r * MM;
    const stone = [0.06, 0.061, 0.066];
    const lit = form.letters.length > 0 ? 1 : 0;
    const bands = [0.125, 0.375, 0.625, 0.875].map((h) => {
      const r = profile(form, h).r * MM;
      return { r, y: LIFT + h * tall, glow: glowAt(h, r, tall) * r };
    });
    const zoom = Math.tan(FOV / 2);
    const cos = Math.cos(LOOK_DOWN), sin = Math.sin(LOOK_DOWN);
    const colour = [0, 0, 0];

    return (py: number) => {
      const v = (1 - ((py + 0.5) / height) * 2 - shiftY) * zoom;
      for (let px = 0; px < width; px++) {
        const u = (((px + 0.5) / width) * 2 - 1 - shiftX) * zoom * (width / height);
        const length = Math.sqrt(u * u + v * v + 1);
        const rx = u / length, ry = (v * cos - sin) / length, rz = (-v * sin - cos) / length;

        const sky = mix(1.25, 0.42, smoothstep(-0.02, 0.42, ry));
        for (let k = 0; k < 3; k++) colour[k] = NIGHT[k] * sky;

        if (ry < -0.0005) {
          const t = -eye[1] / ry;
          const x = rx * t, z = eye[2] + rz * t;
          const d = Math.sqrt(x * x + z * z);

          let pool = 0;
          for (const band of bands) {
            const side = Math.max(d - band.r * 0.55, 0.05);
            const q = side * side + band.y * band.y;
            pool += (band.glow * band.y) / (q * Math.sqrt(q));
          }
          // The pleats throw faint rays, the way a fluted shade does.
          const angle = Math.atan2(z, x) - SPIN;
          const rays = 1 + 0.09 * Math.cos(form.pleats * (angle + form.twist * 0.25)) *
            smoothstep(foot * 0.9, foot * 1.7, d) * Math.exp(-d * 0.55);
          const spill = Math.exp(-Math.abs(d - foot * 1.02) * 15) * 0.85;
          const light = lit * (pool * rays * 5.2 + spill * 5);
          const shade = 1 - 0.144 * lit * Math.exp(-Math.max(d - foot, 0) * 5.5);

          // Soft reflection: where the mirrored ray passes closest to the lamp.
          let mirror = 0;
          const tc = -(x * rx + z * rz) / Math.max(rx * rx + rz * rz, 1e-5);
          if (lit && tc > 0) {
            const qx = x + rx * tc, qy = -ry * tc, qz = z + rz * tc;
            const h = (qy - LIFT) / tall;
            const blur = 0.03 + 0.2 * tc, soft = blur / Math.max(tall, 0.2);
            const at = Math.min(1, Math.max(0, h));
            const r = profile(form, at).r * MM;
            const cover = (1 - smoothstep(r - blur, r + blur, Math.sqrt(qx * qx + qz * qz))) *
              smoothstep(-soft, soft, h) * (1 - smoothstep(1 - soft, 1 + soft, h));
            const fresnel = (0.03 + 0.6 * (1 + ry) ** 6) * Math.exp(-1.15 * qy);
            mirror = glowAt(at, r, tall) * cover * fresnel * 3;
          }
          const seen = Math.exp(-t * 0.055) * smoothstep(0.0005, 0.03, -ry);
          const tint = [1, 0.94, 0.8];
          for (let k = 0; k < 3; k++) {
            const ground = stone[k] * (NIGHT[k] * 9 * shade + WARM[k] * light) + WARM[k] * tint[k] * mirror;
            colour[k] = mix(colour[k], ground, seen);
          }
        }

        // Glow in the air around the lamp.
        let air = 0;
        for (const band of bands) {
          const cy = band.y - eye[1], cz = -eye[2];
          const along = Math.max(cy * ry + cz * rz, 0);
          const q = cy * cy + cz * cz - along * along;
          air += 0.25 * (0.02 / (q + 0.34) + 0.01 / (q + 2.6));
        }
        air *= lit;
        colour[0] += WARM[0] * air;
        colour[1] += WARM[1] * 0.86 * air;
        colour[2] += WARM[2] * 0.72 * air;

        const i = (py * width + px) * 4;
        present(colour, out, i);
        // Dither: eight-bit night gradients band without it.
        const noise = grain(px, py) + grain(py + 71.7, px + 71.7) - 1;
        out[i] += noise;
        out[i + 1] += noise;
        out[i + 2] += noise;
        out[i + 3] = 255;
      }
    };
  }

  // ---------------------------------------------------- the base and the wall

  function* drawWall(): Generator<undefined, void> {
    const widest = Math.max(...form.radii) * 1.1 * MM;
    const top = LIFT + form.height * MM;

    // Only the part of the picture the lamp covers is worked out twice over.
    const corners = [-widest, widest].flatMap((x) => [-widest, widest].flatMap((z) => [0, top].map((y) => place(x, y, z))));
    const left = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[0])) / SS) - 1);
    const right = Math.min(width, Math.ceil(Math.max(...corners.map((c) => c[0])) / SS) + 1);
    const upper = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[1])) / SS) - 1);
    const lower = Math.min(height, Math.ceil(Math.max(...corners.map((c) => c[1])) / SS) + 1);
    const W = (right - left) * SS, H = (lower - upper) * SS;
    if (W <= 0 || H <= 0) return;
    const colour = new Float32Array(W * H * 3);
    const depth = new Float32Array(W * H).fill(-Infinity);

    // The base it stands on
    const puck = profile(form, 0).r * 0.86 * MM;
    const side = [9, 8, 10], lid = [30, 21, 13];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * 2 * Math.PI, b = ((i + 1) / 96) * 2 * Math.PI;
      const at = (angle: number, r: number, y: number, c: number[]) =>
        [...place(Math.cos(angle) * r, y, Math.sin(angle) * r), ...c];
      triangle(at(a, puck, 0.004, side), at(b, puck, 0.004, side), at(a, puck, 0.061, side));
      triangle(at(b, puck, 0.004, side), at(b, puck, 0.061, side), at(a, puck, 0.061, side));
      triangle(at(a, puck, 0.061, lid), at(b, puck, 0.061, lid), at(0, 0, 0.061, lid));
    }

    const cols = form.pleats * 14;
    const rows = Math.min(520, Math.max(SAMPLES, Math.round((H / SS) * 0.8)));
    let previous: number[][] = [];
    for (let j = 0; j <= rows; j++) {
      const row: number[][] = [];
      for (let i = 0; i <= cols; i++) row.push(wall(j / rows, (i / cols) * 2 * Math.PI, j));
      if (j > 0) for (let i = 0; i < cols; i++) quad(previous[i], previous[i + 1], row[i], row[i + 1]);
      previous = row;
      yield;
    }
    for (let y = 0; y < H / SS; y++) {
      settle(y);
      yield;
    }

    /** Average one row down to size, over what's behind it. */
    function settle(y: number) {
      for (let x = 0; x < W / SS; x++) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let sy = 0; sy < SS; sy++) {
          for (let sx = 0; sx < SS; sx++) {
            const from = (y * SS + sy) * W + x * SS + sx;
            if (depth[from] === -Infinity) continue;
            r += colour[from * 3];
            g += colour[from * 3 + 1];
            b += colour[from * 3 + 2];
            n++;
          }
        }
        if (n === 0) continue;
        const i = ((y + upper) * width + x + left) * 4;
        const cover = n / (SS * SS);
        const behind = view.cutout ? 0 : 1 - cover;
        const share = view.cutout ? 1 / n : 1 / (SS * SS);
        out[i] = r * share + out[i] * behind;
        out[i + 1] = g * share + out[i + 1] * behind;
        out[i + 2] = b * share + out[i + 2] * behind;
        out[i + 3] = view.cutout ? cover * 255 : 255;
      }
    }

    /** World to doubled pixels, plus a depth that grows toward the camera. */
    function place(x: number, y: number, z: number): [number, number, number] {
      const m = camera;
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return [
        (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5) * width * SS,
        (0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5) * height * SS,
        1 / w,
      ];
    }

    /** One point of the wall: where it lands, then its colour outside and in. */
    function wall(h: number, theta: number, row: number): number[] {
      const { r: base, dr } = profile(form, h);
      const fold = Math.max(0, form.foldA * base - form.foldB * base * base);
      const dFold = form.foldA - 2 * form.foldB * base;
      const phase = form.pleats * (theta + form.twist * h);
      const wave = Math.cos(phase) + FOLD * Math.cos(2 * phase);
      const dWave = -Math.sin(phase) - 2 * FOLD * Math.sin(2 * phase);
      const r = base + fold * wave;
      const rTheta = fold * form.pleats * dWave;
      const rZ = (dr * (1 + dFold * wave) + fold * form.pleats * form.twist * dWave) / form.height;

      const a = theta + SPIN;
      const ca = Math.cos(a), sa = Math.sin(a);
      let nx = ca * r + sa * rTheta, ny = -r * rZ, nz = sa * r - ca * rTheta;
      const length = Math.hypot(nx, ny, nz);
      nx /= length;
      ny /= length;
      nz /= length;

      let direct = 0, slant = 0;
      for (const [at, weight] of SOURCES) {
        const lx = -ca * r * MM, ly = (at - h) * form.height * MM, lz = -sa * r * MM;
        const d2 = lx * lx + ly * ly + lz * lz;
        const c = Math.max(0, -(nx * lx + ny * ly + nz * lz) / Math.sqrt(d2));
        direct += (weight * c) / d2;
        slant += weight * (1 / Math.max(c, 0.24) - 1);
      }
      direct *= 0.3;

      const x = ca * r * MM, y = LIFT + h * form.height * MM, z = sa * r * MM;
      const ex = eye[0] - x, ey = eye[1] - y, ez = eye[2] - z;
      const facing = 0.72 + (0.28 * Math.abs(nx * ex + ny * ey + nz * ez)) / Math.hypot(ex, ey, ez);
      const pleat = Math.min(0.85, Math.max(0, fold / 5));
      const open = mix(1, 0.5 + 0.5 * Math.min(1, Math.max(-1, wave)), pleat);
      const bounce = 0.125 * mix(1, 0.58, smoothstep(0.3, 1, h));
      const layer = 1 + (unit(hash(`layer${row}`)) - 0.5) * 0.05 + (unit(hash(`band${row >> 3}`)) - 0.5) * 0.05;
      const fall = mix(1.75, 0.8, smoothstep(0, 0.92, h)) * (1 + 0.6 * smoothstep(0.985, 1, h));
      const deep = mix(2.6, 0.62, smoothstep(0.62, 1, h)) * (0.82 + 0.3 * wave * Math.min(1, fold / 4));

      const point: number[] = [...place(x, y, z), 0, 0, 0, 0, 0, 0];
      // The longer the way through the plastic, the deeper and warmer the light.
      present(
        PLASTIC.map(([warm, thick, soft]) =>
          warm * (direct * Math.exp(-thick * slant) + bounce * mix(0.72, 1.12, open) * Math.exp(-soft)) * layer * facing * fall * 6.2),
        point, 3,
      );
      present(PLASTIC.map(([warm]) => warm * (direct * 1.3 + bounce * 1.25) * deep * 6.4), point, 6);
      return point;
    }

    function quad(a: number[], b: number[], c: number[], d: number[]) {
      // Going round the lamp, near walls run left on screen and far walls run right.
      const inner = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
      triangle(a, b, c, inner ? 6 : 3);
      triangle(b, d, c, inner ? 6 : 3);
    }

    function triangle(a: number[], b: number[], c: number[], from = 3) {
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-6) return;
      const ox = left * SS, oy = upper * SS;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - ox));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]) - ox));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) - oy));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1]) - oy));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + ox + 0.5, py = y + oy + 0.5;
          const u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
          const v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
          const w = 1 - u - v;
          if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
          const z = u * a[2] + v * b[2] + w * c[2];
          const at = y * W + x;
          if (z <= depth[at]) continue;
          depth[at] = z;
          for (let k = 0; k < 3; k++) {
            colour[at * 3 + k] = u * a[from + k] + v * b[from + k] + w * c[from + k];
          }
        }
      }
    }
  }
}

/** The lamp's plastic, per colour: its tint, and how fast it swallows light. */
const PLASTIC = [
  [1, 0.4, 0.04],
  [0.557, 0.78, 0.24],
  [0.227, 1.45, 0.62],
] as const;

/** Light leaving the wall at height h, pleats ignored: for reflections and spill. */
function glowAt(h: number, radius: number, tall: number): number {
  let e = 0;
  for (const [at, weight] of SOURCES) {
    const dy = (at - h) * tall;
    const d2 = radius * radius + dy * dy;
    e += (weight * radius) / (d2 * Math.sqrt(d2));
  }
  return e * 0.3 + 0.16;
}

function grain(x: number, y: number): number {
  const fract = (n: number) => n - Math.floor(n);
  let a = fract(x * 0.1031), b = fract(y * 0.103);
  const d = a * (b + 33.33) + b * (a + 33.33);
  a += d;
  b += d;
  return fract((a + b) * a);
}

/** AgX film response, the same as the shaders: linear light in, 0–255 out. */
function present([r, g, b]: ArrayLike<number> & Iterable<number>, out: number[] | Uint8ClampedArray, at: number) {
  const x = film(0.842479062253094 * r + 0.0784335999999992 * g + 0.0792237451477643 * b);
  const y = film(0.0423282422610123 * r + 0.878468636469772 * g + 0.0791661274605434 * b);
  const z = film(0.0423756549057051 * r + 0.0784336 * g + 0.879142973793104 * b);
  const luma = 0.2126 * x + 0.7152 * y + 0.0722 * z;
  const p = luma + (x - luma) * 1.16, q = luma + (y - luma) * 1.16, s = luma + (z - luma) * 1.16;
  const byte = (c: number) => Math.min(1, Math.max(0, c)) * 255;
  out[at] = byte(1.19687900512017 * p - 0.0980208811401368 * q - 0.0990297440797205 * s);
  out[at + 1] = byte(-0.0528968517574562 * p + 1.15190312990417 * q - 0.0989611768448433 * s);
  out[at + 2] = byte(-0.0529716355144438 * p - 0.0980434501171241 * q + 1.15107367264116 * s);
}

function film(light: number): number {
  const x = Math.min(1, Math.max(0, (Math.log2(Math.max(light, 1e-10)) + 12.47393) / 16.5));
  const x2 = x * x, x4 = x2 * x2;
  return Math.max(0, 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232) ** 1.28;
}
