import type { Vec3 } from "./math.ts";

/**
 * What the live stage and the still pictures agree on, so a lamp looks the
 * same wherever it's drawn. Units: 1 = 100 mm; colours are linear light.
 */
export const MM = 0.01;
export const FOV = (24 * Math.PI) / 180;
/** Height the shade floats above the table; light spills through this gap. */
export const LIFT = 0.075;
/** What the camera looks at, and from how far above, when a lamp stands alone. */
export const LOOK_AT = 0.8;
export const LOOK_DOWN = 0.125;

export const NIGHT: Vec3 = [0.0024, 0.0042, 0.0098];
export const WARM: Vec3 = [1, 0.565, 0.235];
/** Points up the axis that stand in for the LED: height, share of the light. */
export const SOURCES = [
  [0.13, 0.46],
  [0.32, 0.34],
  [0.54, 0.2],
] as const;

/** Camera distance at which a full-size lamp fills this much of the height. */
export const distanceFor = (fill: number) => 0.975 / (Math.tan(FOV / 2) * fill);
