/** When to draw the stage, and how finely. */

/**
 * The least time between two frames, in milliseconds: while something moves,
 * and while the lamp only turns. No screen's own rhythm falls on either line,
 * or it would miss frames at random.
 */
export const MOVING = 11.6;
export const TURNING = 23.2;

/** Longer than this between frames, and movement stops looking smooth. */
const SLOW = 24;

/**
 * Draws fewer pixels on a device that can't keep up with all of them, but only
 * where that helps. An iPhone saving its battery shows 30 frames a second
 * however little there is to draw, so there the lamp may as well be sharp.
 */
export class Sharpness {
  /** How many of the pixels to draw, each way. */
  share = 1;
  /** Finding out whether fewer would help. Keep the frames coming until it's done. */
  trying = false;
  /** Below zero, the page is still settling in. */
  private frames = -60;
  private total = 0;
  private tries = 0;
  /** How long a frame took with every pixel drawn. */
  private before = 0;

  /** Give it the time each moving frame took. Says whether `share` has changed. */
  took(ms: number): boolean {
    // The first few after a change are never typical.
    if (++this.frames <= 12) return false;
    this.total += Math.min(ms, 100);
    if (this.frames < 42) return false;
    const usual = this.total / 30;
    this.frames = this.total = 0;

    const { share } = this;
    if (this.trying) {
      this.trying = false;
      this.share = usual < this.before * 0.8 ? 0.75 : 1;
      // Something else was slow. It may have been passing, so look again, once, later.
      if (this.share === 1) this.frames = -600;
    } else if (usual > SLOW && share === 1 && this.tries < 2) {
      this.tries++;
      this.trying = true;
      this.before = usual;
      this.share = 0.5;
    } else if (usual > SLOW && share === 0.75) {
      this.share = 0.5;
    }
    return this.share !== share;
  }
}
