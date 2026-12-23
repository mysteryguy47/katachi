import type { Vec3 } from "@/lib/form/math";

/** Each has a render of its own. The night is always there, and the little houses share one. */
export const LIGHTS = ["night", "pagoda", "lotus", "stoned", "wave", "moon", "tree", "homes"] as const;
export type Light = (typeof LIGHTS)[number];

/** The lights that are lamps from the shop, and where to find each of them there. */
export const LAMPS = { pagoda: "pagoda", lotus: "lotus", moon: "black-hole", wave: "the-wave", stoned: "pebble" } as const;
export type Lamp = keyof typeof LAMPS;

/** One render of the town for wide screens, and one for tall ones. */
export type Shape = "wide" | "tall";

/** What Blender knows about a render, in metres. */
export type Place = {
  width: number;
  height: number;
  /** How far a metre reaches across the picture, a metre away: 1 is all of it. */
  lens: number;
  shift: readonly [number, number];
  /** From the town to the camera, column by column. */
  view: readonly number[];
  /** The distance that stays put when the viewer steps aside. */
  focus: number;
  /** One over the distance to the nearest thing. */
  nearest: number;
  /** How much each render was brightened before it was stored. */
  gains: Record<Light, number>;
  spots: Record<Lamp | "tree", { at: Vec3; r: number }>;
  windows: readonly Vec3[];
  tree: { at: Vec3; height: number; radius: number };
};

/** Seen from the camera: right, up, and minus the distance. */
export function inView({ view: m }: Place, [x, y, z]: Vec3): Vec3 {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

/** How far a metre reaches, a metre away, in half pictures. */
export const reach = ({ lens, width, height }: Place): [number, number] => [lens * 2, (lens * 2 * width) / height];

export const shiftOf = ({ shift, width, height }: Place): [number, number] => [shift[0] * 2, (shift[1] * 2 * width) / height];

/** Where a spot in the town is in the picture, −1…1 each way, and how far off. */
export function inPicture(place: Place, spot: Vec3): { x: number; y: number; far: number } {
  const [x, y, z] = inView(place, spot);
  const [lx, ly] = reach(place), [sx, sy] = shiftOf(place);
  return { x: (lx * x) / -z - sx, y: (ly * y) / -z - sy, far: -z };
}
