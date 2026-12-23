import { finishPrograms, openGraphics, programsReady, startProgram, type Program } from "@/components/stage/graphics";
import { MOVING, Sharpness, TURNING } from "@/components/stage/pace";
import { approach, clamp, mix, smoothstep, type Vec3 } from "@/lib/form/math";
import { LIGHTS, inPicture, inView, reach, shiftOf, type Lamp, type Light, type Place } from "./places";
import {
  COVER_VERTEX, GLINT_FRAGMENT, GLINT_VERTEX, LINE_FRAGMENT, LINE_VERTEX, SNOW_FRAGMENT, STORE_FRAGMENT,
  TOWN_FRAGMENT, mixFragment, snowVertex,
} from "./shaders";

const TAU = Math.PI * 2;
const MOST_PIXELS = 3.7e6;
/** How much more of the picture is mixed than is seen, so there's room to step aside. */
const SPARE = 0.012;

const TURNS = 60;
const PIECES = TURNS * 110;
const SNOW = { wide: 760, tall: 420 };
const STARS = 230;
const BULBS = 46;
const SPARKS = 150;

/** The opening, in seconds. The Pagoda is lit when it starts, as in the first picture. */
const FALLS = 0.5;
const LANDS = 1.9;
const TOPS = 5.1;
const WAKES: Partial<Record<Light, number>> = { lotus: 2.9, moon: 3.6, wave: 4.2, stoned: 4.8 };
const FIRST_WINDOW = 1.5;
const OPENED = 6.2;

export type TownOptions = {
  place: Place;
  /** Where the renders are: this, then `-lotus.avif` and so on. */
  files: string;
  /** How many of the little windows are lit. */
  nights: number;
  /** Everything on from the start, for someone who has seen it come on before. */
  quick: boolean;
  /** The opening is over, and everything that will be lit is. */
  onOpened: () => void;
  onLost: () => void;
};

/** Where something is on the page, in CSS pixels. */
type Box = { left: number; top: number; width: number; height: number };

type Spark = { at: Vec3; way: Vec3; age: number; life: number; size: number };

/** The same numbers every time, so the stars don't move between visits. */
function chances(seed: number) {
  let n = seed;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Town {
  private gl: WebGL2RenderingContext;
  private programs: Record<"store" | "mix" | "town" | "glint" | "line" | "snow", Program>;
  private cover!: WebGLVertexArrayObject;
  private quad!: WebGLVertexArrayObject;
  private strip!: WebGLVertexArrayObject;
  private glints!: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; data: Float32Array };
  private luma!: WebGLTexture;
  private tint!: WebGLTexture;
  private near!: WebGLTexture;
  /** How large the renders are kept. */
  private kept: [number, number] = [0, 0];
  private mixed: WebGLTexture | null = null;
  private frame!: WebGLFramebuffer;

  private screen: Box = { left: 0, top: 0, width: 1, height: 1 };
  private picture: Box = { left: 0, top: 0, width: 1, height: 1 };
  private dpr = 1;
  private sharpness = new Sharpness();
  /** From the picture to the screen: scale, then offset. */
  private fit: [number, number, number, number] = [1, 1, 0, 0];
  /** The part of the picture that is mixed: its lower left corner, and its size. */
  private held: [number, number, number, number] = [-1, -1, 2, 2];
  private stale = true;

  private wanted = Object.fromEntries(LIGHTS.map((light) => [light, true])) as Record<Light, boolean>;
  private level = new Float32Array(LIGHTS.length);
  private windows: { x: number; y: number; level: number; wakes: number; lit: boolean }[];
  private clock = 0;
  private drawn = 0;
  private flare = 0;
  private opened = false;
  private step = { x: 0, y: 0, tx: 0, ty: 0 };
  private lift = 0;

  private sky: { at: Vec3; size: number; light: Vec3; pace: number; phase: number; rays: number }[] = [];
  private bulbs: { u: number; at: Vec3; front: number; pace: number; phase: number }[] = [];
  private sparks: Spark[] = [];
  private chance = chances(25);

  private raf = 0;
  private running = false;
  private still = false;
  private last = 0;
  private dead = false;

  /** Rejects if anything is missing: a graphics chip, a render, or a browser that can read it. */
  static async create(canvas: HTMLCanvasElement, options: TownOptions, signal: AbortSignal): Promise<Town> {
    const town = new Town(canvas, options);
    try {
      const names = [...LIGHTS.map((light) => `${light}.avif`), "near.webp"];
      const [files] = await Promise.all([
        Promise.all(names.map(async (name) => {
          const response = await fetch(`${options.files}-${name}`, { signal, priority: "low" });
          if (!response.ok) throw new Error(`${name} is missing (${response.status})`);
          return response.blob();
        })),
        programsReady(town.gl, town.programs, () => !town.dead),
      ]);
      finishPrograms(town.gl, town.programs);
      town.build();
      // One at a time: opened, a render takes up sixty times the room.
      for (const [i, file] of files.entries()) {
        const picture = await createImageBitmap(file, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
        if (signal.aborted || town.dead) throw new Error("Not wanted any more");
        if (i < LIGHTS.length) town.store(i, picture);
        else town.setNear(picture);
        picture.close();
        await new Promise((next) => setTimeout(next));
      }
      if (signal.aborted || town.dead) throw new Error("Not wanted any more");
      town.finish();
    } catch (error) {
      town.dispose();
      throw error;
    }
    return town;
  }

  private constructor(private canvas: HTMLCanvasElement, private options: TownOptions) {
    const gl = openGraphics(canvas, { antialias: false, depth: false });
    this.gl = gl;
    canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.programs = {
      store: startProgram(gl, COVER_VERTEX, STORE_FRAGMENT),
      mix: startProgram(gl, COVER_VERTEX, mixFragment(LIGHTS.length, options.place.windows.length)),
      town: startProgram(gl, COVER_VERTEX, TOWN_FRAGMENT),
      glint: startProgram(gl, GLINT_VERTEX, GLINT_FRAGMENT),
      line: startProgram(gl, LINE_VERTEX, LINE_FRAGMENT),
      snow: startProgram(gl, snowVertex(SHINING.length), SNOW_FRAGMENT),
    };

    const { place, nights, quick } = options;
    // The last window left is the one nearest the Pagoda.
    const home = inPicture(place, place.spots.pagoda.at);
    const spots = place.windows.map((at) => inPicture(place, at));
    const order = spots.map((_, i) => i).sort((a, b) => Math.abs(spots[a].x - home.x) - Math.abs(spots[b].x - home.x));
    this.windows = spots.map(({ x, y }, i) => {
      const lit = order.indexOf(i) < nights;
      return { x, y, lit, level: quick && lit ? 1 : 0, wakes: FIRST_WINDOW + this.chance() * 3 };
    });
    this.scatter();
    this.level.fill(quick ? 1 : 0);
    this.level[LIGHTS.indexOf("night")] = this.level[LIGHTS.indexOf("pagoda")] = this.level[LIGHTS.indexOf("homes")] = 1;
    if (quick) {
      this.clock = OPENED;
      this.drawn = 1;
      this.opened = true;
    }
  }

  // ------------------------------------------------------------ public API

  setLight(lamp: Lamp, on: boolean) {
    this.wanted[lamp] = on;
    this.wake();
  }

  setNights(nights: number) {
    if (nights === this.options.nights) return;
    const home = inPicture(this.options.place, this.options.place.spots.pagoda.at);
    [...this.windows]
      .sort((a, b) => Math.abs(a.x - home.x) - Math.abs(b.x - home.x))
      .forEach((window, i) => (window.lit = i < nights));
    this.options.nights = nights;
    this.wake();
  }

  /** Where the pointer is over the town, −1…1 each way. */
  look(x: number, y: number) {
    this.step.tx = x * 0.0046;
    this.step.ty = -y * 0.0018;
    this.wake();
  }

  /** How far the page has been scrolled past it, 0…1. The viewer rises a little. */
  setLift(lift: number) {
    this.lift = lift * 0.006;
    this.wake();
  }

  /** Where the canvas is, and where the whole picture would be behind it. */
  resize(screen: Box, picture: Box, dpr: number) {
    if (screen.width < 1 || screen.height < 1) return;
    this.screen = screen;
    this.picture = picture;
    this.dpr = dpr;
    this.applySize();
    this.wake();
  }

  start() {
    this.running = true;
    this.wake();
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** Holds everything where it is. The lamps still answer. */
  setStill(still: boolean) {
    this.still = still;
    if (still && !this.opened) this.skip();
    this.wake();
  }

  dispose() {
    this.stop();
    this.dead = true;
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  // ----------------------------------------------------------------- loop

  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.stop();
    if (this.dead) return;
    this.dead = true;
    this.options.onLost();
  };

  private wake() {
    if (!this.running || this.dead || this.raf) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.running) return;
    const busy = this.sharpness.trying || this.busy();
    const first = this.last === 0;
    if (first || now - this.last >= (busy ? MOVING : TURNING)) {
      // In real time, down to ten frames a second.
      const dt = first ? 1 / 60 : Math.min(0.1, (now - this.last) / 1000);
      if (!first && busy && this.sharpness.took(now - this.last)) this.applySize();
      this.last = now;
      this.update(dt);
      this.draw();
      if (this.still && !this.busy()) return;
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  /** Anything moving besides the snow? */
  private busy(): boolean {
    const { step } = this;
    return !this.opened || this.stale || Math.abs(step.x - step.tx) + Math.abs(step.y - step.ty - this.lift) > 0.00006;
  }

  /** To the end of the opening, with everything on. */
  private skip() {
    this.clock = OPENED;
    this.drawn = 1;
    this.flare = 0;
    this.sparks = [];
  }

  private update(dt: number) {
    if (!this.still) this.clock += dt;
    const { clock, step } = this;

    if (this.drawn < 1 && clock > LANDS) {
      const t = clamp((clock - LANDS) / (TOPS - LANDS));
      this.drawn = mix(t, smoothstep(0, 1, t), 0.7);
      if (t >= 1) {
        this.drawn = 1;
        this.flare = 1;
        for (let i = 0; i < 44; i++) this.spark(this.tip(), 0.075, 1.5);
      }
    }
    this.flare = approach(this.flare, 0, 1.3, dt);
    if (this.flare < 0.004) this.flare = 0;

    // A warm LED comes up in a moment, and goes out a little faster.
    const settle = (now: number, to: number) => {
      if (now === to) return now;
      this.stale = true;
      const next = approach(now, to, to > now ? 4.2 : 7, dt);
      return Math.abs(next - to) < 0.003 ? to : next;
    };
    LIGHTS.forEach((light, i) => {
      const awake = clock >= (WAKES[light] ?? 0);
      const full = light === "tree" ? Math.pow(this.drawn, 0.7) * (1 + this.flare * 0.5) : 1;
      this.level[i] = settle(this.level[i], this.wanted[light] && awake ? full : 0);
    });
    for (const window of this.windows) window.level = settle(window.level, window.lit && clock >= window.wakes ? 1 : 0);

    // Standing still, nobody quite stands still.
    const sway = this.still ? 0 : 1;
    step.x = approach(step.x, step.tx, 3.2, dt);
    step.y = approach(step.y, step.ty + this.lift, 3.2, dt);
    this.aside = [step.x + Math.sin(clock * 0.31) * 0.0011 * sway, step.y + Math.sin(clock * 0.23 + 1) * 0.0006 * sway];

    if (!this.still) {
      const star = this.star();
      if (star && clock > FALLS && this.drawn < 1) {
        for (let n = dt * (clock < LANDS ? 90 : 46); n > 0; n--) if (n > 1 || this.chance() < n) this.spark(star.at, 0.02, 1);
      }
      for (const spark of this.sparks) {
        spark.age += dt;
        spark.way[1] -= 0.055 * dt;
        for (let i = 0; i < 3; i++) spark.at[i] += spark.way[i] * dt;
      }
      this.sparks = this.sparks.filter((spark) => spark.age < spark.life);
    }

    if (!this.opened && clock >= OPENED) {
      this.opened = true;
      this.options.onOpened();
    }
  }

  private aside: [number, number] = [0, 0];

  // ------------------------------------------------------------- the star

  /** The tree's line, as in the shader. */
  private branch(u: number, angle: number): Vec3 {
    const { at, height, radius } = this.options.place.tree;
    const left = 1 - u, tier = (u * 4) % 1;
    const skirt = mix(0.70 + 0.46 * Math.pow(1 - tier, 1.7), 1.16, smoothstep(0.965, 1, tier));
    const r = radius * Math.pow(left, 0.86) * mix(1, skirt, smoothstep(0, 0.1, left)) + 0.004 * u;
    return inView(this.options.place, [at[0] + r * Math.cos(angle), at[1] + r * Math.sin(angle), at[2] + u * height]);
  }

  private tip(): Vec3 {
    const { at, height } = this.options.place.tree;
    return inView(this.options.place, [at[0], at[1], at[2] + height + 0.011]);
  }

  /** A star falls into the town, draws the tree in one line, and stays on top of it. */
  private star(): { at: Vec3; bright: number } | null {
    const { clock, drawn } = this;
    const { place } = this.options;
    if (clock < FALLS) return null;
    if (drawn >= 1) return { at: this.tip(), bright: 1 + this.flare * 1.6 + Math.sin(clock * 2.1) * 0.07 };
    if (clock >= LANDS) {
      const lift = smoothstep(0.93, 1, drawn), on = this.branch(drawn, clock * 17), top = this.tip();
      return { at: [0, 1, 2].map((i) => mix(on[i], top[i], lift)) as Vec3, bright: 1.15 };
    }
    const t = Math.pow((clock - FALLS) / (LANDS - FALLS), 1.35);
    const [lx, ly] = reach(place), [sx, sy] = shiftOf(place);
    const [fx, fy, ox, oy] = this.fit;
    const from = (x: number, y: number, far: number): Vec3 => [(((x - ox) / fx + sx) * far) / lx, (((y - oy) / fy + sy) * far) / ly, -far];
    const foot = this.branch(0, LANDS * 17);
    const a = from(-0.62, 1.12, 3.4), b = from(0.1, 0.86, 2.1);
    return {
      at: [0, 1, 2].map((i) => mix(mix(a[i], b[i], t), mix(b[i], foot[i], t), t)) as Vec3,
      bright: smoothstep(0, 0.12, t) * 1.25,
    };
  }

  private spark(at: Vec3, speed: number, life: number) {
    if (this.sparks.length >= SPARKS) return;
    const way = [0, 0, 0].map(() => (this.chance() + this.chance() + this.chance() - 1.5) * speed * -at[2]) as Vec3;
    this.sparks.push({ at: [...at], way, age: 0, life: life * mix(0.5, 1.2, this.chance()), size: mix(0.006, 0.014, this.chance() ** 2) });
  }

  private scatter() {
    const { place } = this.options;
    const [lx, ly] = reach(place), [sx, sy] = shiftOf(place);
    const FAR = 400;
    for (let i = 0; i < STARS; i++) {
      const x = mix(-1.04, 1.04, this.chance()), y = mix(1.04, 0.1, this.chance() ** 1.25);
      const bright = 0.10 + 0.95 * this.chance() ** 7, warm = this.chance();
      this.sky.push({
        at: [((x + sx) * FAR) / lx, ((y + sy) * FAR) / ly, -FAR],
        size: 0.0055 + 0.013 * bright,
        light: [mix(0.72, 1, warm) * bright, mix(0.84, 0.90, warm) * bright, mix(1, 0.76, warm) * bright],
        pace: mix(0.5, 2.2, this.chance()),
        phase: this.chance() * TAU,
        rays: bright > 0.62 ? 0.35 : 0,
      });
    }
    const { tree } = place;
    for (let i = 0; i < BULBS; i++) {
      const u = 1 - Math.sqrt(1 - ((i + 0.5) / BULBS) * 0.94);
      const at = this.branch(u, u * TURNS * TAU), middle = inView(place, [tree.at[0], tree.at[1], tree.at[2] + tree.height * u]);
      const out = at.map((v, axis) => v - middle[axis]);
      const facing = -out.reduce((sum, v, axis) => sum + v * middle[axis], 0) / (Math.hypot(...out) * Math.hypot(...middle));
      // The ones round the back shine through a little.
      this.bulbs.push({ u, at, front: mix(0.1, 1, smoothstep(-0.2, 0.5, facing)), pace: mix(0.7, 1.9, this.chance()), phase: this.chance() * TAU });
    }
  }

  // ----------------------------------------------------------------- draw

  private draw() {
    const { gl, programs, options: { place } } = this;
    if (this.stale) this.mixLights();
    this.stale = false;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    this.use(programs.town);
    gl.uniform4fv(programs.town.at("uHeld"), this.held);
    gl.bindVertexArray(this.cover);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    // Light only ever adds, and never past white.
    gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE);
    const aspect = place.width / place.height;
    // A pixel, in half pictures high.
    const pixel = 2 / this.canvas.height / this.fit[1];

    if (this.drawn > 0) {
      const { at, height, radius } = place.tree;
      this.use(programs.line);
      gl.uniformMatrix4fv(programs.line.at("uView"), false, place.view as number[]);
      gl.uniform4f(programs.line.at("uTree"), at[0], at[1], at[2], height);
      gl.uniform4f(programs.line.at("uTurns"), radius, TURNS, PIECES, this.drawn);
      const far = inPicture(place, at).far;
      gl.uniform1f(programs.line.at("uTime"), this.clock);
      gl.bindVertexArray(this.strip);
      // The light round the line, then the line.
      const thick = Math.max(0.9, (0.00135 * reach(place)[1]) / far / pixel);
      for (const [width, bright, soft] of [[Math.max(6, thick * 7), 0.17, 1], [thick, 1, 0]]) {
        gl.uniform4f(programs.line.at("uPen"), this.canvas.width, this.canvas.height, width, bright);
        gl.uniform1i(programs.line.at("uSoft"), soft);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(PIECES * this.drawn));
      }
    }

    const glints = this.lightGlints();
    this.use(programs.glint);
    gl.uniform1f(programs.glint.at("uAspect"), aspect);
    gl.uniform1f(programs.glint.at("uLeast"), pixel * 2.4);
    gl.bindVertexArray(this.glints.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, glints);

    this.use(programs.snow);
    gl.uniform1f(programs.snow.at("uTime"), this.clock + 40);
    gl.uniform1f(programs.snow.at("uAspect"), aspect);
    gl.uniform1f(programs.snow.at("uLeast"), pixel * 0.95);
    gl.uniform4fv(programs.snow.at("uLamp[0]"), SHINING.flatMap(({ light, power }) => {
      const spot = place.spots[light as keyof Place["spots"]];
      return [...inView(place, spot.at), power * this.level[LIGHTS.indexOf(light)]];
    }));
    gl.bindVertexArray(this.quad);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, place.width > place.height ? SNOW.wide : SNOW.tall);
  }

  /** What every program that draws in the picture needs to know. */
  private use(program: Program) {
    const { gl, options: { place } } = this;
    gl.useProgram(program.id);
    gl.uniform2fv(program.at("uLens"), reach(place));
    gl.uniform2fv(program.at("uShift"), shiftOf(place));
    gl.uniform4fv(program.at("uFit"), this.fit);
    gl.uniform3f(program.at("uStep"), this.aside[0], this.aside[1], 1 / place.focus);
    gl.uniform1f(program.at("uNearest"), place.nearest);
    gl.uniform1i(program.at("uNear"), 2);
    gl.uniform1i(program.at("uMixed"), 3);
  }

  private lightGlints(): number {
    const { data, buffer } = this.glints;
    const { clock } = this;
    let n = 0;
    const add = (at: Vec3, size: number, r: number, g: number, b: number, rays: number) => {
      data.set([at[0], at[1], at[2], size, r, g, b, rays], n++ * 8);
    };
    for (const { at, size, light, pace, phase, rays } of this.sky) {
      const k = 0.72 + 0.28 * Math.sin(clock * pace + phase);
      add(at, size, light[0] * k, light[1] * k, light[2] * k, rays);
    }
    if (this.drawn > 0) {
      const { tree } = this.options.place;
      const glow = this.level[LIGHTS.indexOf("tree")];
      // The haze of light round it.
      for (const [u, size, k] of [[0.16, 0.36, 0.75], [0.42, 0.30, 0.65], [0.72, 0.22, 0.5]] as const) {
        add(inView(this.options.place, [tree.at[0], tree.at[1], tree.at[2] + tree.height * u]), size, 1 * k * glow, 0.56 * k * glow, 0.20 * k * glow, -1);
      }
      for (const { u, at, front, pace, phase } of this.bulbs) {
        if (u > this.drawn) continue;
        const k = (0.42 + 0.95 * Math.max(0, Math.sin(clock * pace + phase)) ** 7) * front;
        add(at, 0.017 + 0.021 * k, 1 * k, 0.84 * k, 0.58 * k, 0.34);
      }
    }
    for (const { at, age, life, size } of this.sparks) {
      const k = (1 - age / life) ** 1.6 * 0.95;
      add(at, size, 1 * k, 0.76 * k, 0.42 * k, 0.15);
    }
    const star = this.star();
    if (star) {
      const near = clamp(1.25 / -star.at[2], 0.5, 1.2);
      add(star.at, 0.15 * near * (0.9 + 0.35 * this.flare), 1 * star.bright, 0.88 * star.bright, 0.66 * star.bright, 0.62);
    }
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8);
    return n;
  }

  /** Adds up the lights that are on. Only needed when one of them changes. */
  private mixLights() {
    const { gl, programs: { mix: program }, options: { place }, mixed } = this;
    if (!mixed) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mixed, 0);
    gl.viewport(0, 0, this.mixedSize[0], this.mixedSize[1]);
    gl.disable(gl.BLEND);
    gl.useProgram(program.id);
    gl.uniform1i(program.at("uLuma"), 0);
    gl.uniform1i(program.at("uTint"), 1);
    gl.uniform1fv(program.at("uOn[0]"), this.level);
    gl.uniform1fv(program.at("uGain[0]"), LIGHTS.map((light) => place.gains[light]));
    gl.uniform3fv(program.at("uWindow[0]"), this.windows.flatMap(({ x, y, level }) => [x, y, level]));
    gl.uniform4fv(program.at("uHeld"), this.held);
    gl.uniform1f(program.at("uAspect"), place.width / place.height);
    gl.bindVertexArray(this.cover);
    // The mixture can't be read while it's being made.
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, mixed);
  }

  // ----------------------------------------------------------------- size

  private mixedSize: [number, number] = [0, 0];

  private applySize() {
    const { gl, screen, picture, options: { place } } = this;
    if (!this.frame) return;
    const fx = picture.width / screen.width, fy = picture.height / screen.height;
    this.fit = [
      fx, fy,
      ((picture.left + picture.width / 2 - screen.left) / screen.width) * 2 - 1,
      1 - ((picture.top + picture.height / 2 - screen.top) / screen.height) * 2,
    ];
    const [left, right] = [-1, 1].map((edge) => clamp((edge - this.fit[2]) / fx + edge * SPARE * 2, -1, 1));
    const [foot, top] = [-1, 1].map((edge) => clamp((edge - this.fit[3]) / fy + edge * SPARE * 2, -1, 1));
    this.held = [left, foot, right - left, top - foot];

    // More pixels than the render has would show nothing more.
    const enlarged = picture.width / place.width;
    const fine = Math.min(this.dpr, Math.max(1, 1.06 / enlarged), Math.sqrt(MOST_PIXELS / (screen.width * screen.height))) * this.sharpness.share;
    const w = Math.max(1, Math.round(screen.width * fine)), h = Math.max(1, Math.round(screen.height * fine));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const mw = Math.min(place.width, Math.max(1, Math.ceil((w * fx * (right - left)) / 2)));
    const mh = Math.min(place.height, Math.max(1, Math.ceil((h * fy * (top - foot)) / 2)));
    if (this.mixedSize[0] !== mw || this.mixedSize[1] !== mh) {
      if (this.mixed) gl.deleteTexture(this.mixed);
      this.mixed = this.texture(gl.TEXTURE_2D, gl.TEXTURE3, () => gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB10_A2, mw, mh));
      this.mixedSize = [mw, mh];
    }
    this.stale = true;
  }

  // ------------------------------------------------------------- plumbing

  private texture(kind: number, unit: number, fill: () => void): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.activeTexture(unit);
    gl.bindTexture(kind, texture);
    fill();
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  private build() {
    const { gl, options: { place } } = this;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.frame = gl.createFramebuffer()!;
    // As large as they are, or smaller on a phone that has no room for that.
    for (const share of [1, 0.75, 0.5]) {
      const width = Math.round(place.width * share), height = Math.round(place.height * share);
      this.luma = this.texture(gl.TEXTURE_2D_ARRAY, gl.TEXTURE0, () => gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, width, height, LIGHTS.length));
      this.tint = this.texture(gl.TEXTURE_2D_ARRAY, gl.TEXTURE1, () => gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RG8, width >> 1, height >> 1, LIGHTS.length));
      this.kept = [width, height];
      if (gl.getError() === gl.NO_ERROR) break;
      gl.deleteTexture(this.luma);
      gl.deleteTexture(this.tint);
    }

    const corners = (points: number[]) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      return vao;
    };
    this.cover = corners([-1, -1, 3, -1, -1, 3]);
    this.quad = corners([-1, -1, 1, -1, -1, 1, 1, 1]);
    this.strip = corners([-1, 0, 1, 0, -1, 1, 1, 1]);
    const vao = corners([-1, -1, 1, -1, -1, 1, 1, 1]);
    const buffer = gl.createBuffer()!, data = new Float32Array((STARS + BULBS + SPARKS + 8) * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const at of [1, 2]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, (at - 1) * 16);
      gl.vertexAttribDivisor(at, 1);
    }
    gl.bindVertexArray(null);
    this.glints = { vao, buffer, data };
  }

  /** Puts one lamp's render away: brightness at full size, colour at half. */
  private store(layer: number, picture: ImageBitmap) {
    const { gl, programs: { store }, options: { place }, kept: [width, height] } = this;
    if (picture.width !== place.width || picture.height !== place.height) throw new Error("That isn't the render it should be");
    const whole = this.texture(gl.TEXTURE_2D, gl.TEXTURE4, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture));
    gl.useProgram(store.id);
    gl.uniform1i(store.at("uRender"), 4);
    gl.bindVertexArray(this.cover);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.disable(gl.BLEND);
    for (const [target, half] of [[this.luma, 0], [this.tint, 1]] as const) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, target, 0, layer);
      gl.viewport(0, 0, width >> half, height >> half);
      gl.uniform1i(store.at("uColour"), half);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteTexture(whole);
  }

  private setNear(picture: ImageBitmap) {
    const { gl } = this;
    this.near = this.texture(gl.TEXTURE_2D, gl.TEXTURE2, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture));
  }

  /** Makes sure it can really be drawn before anyone counts on it. */
  private finish() {
    const { gl } = this;
    this.applySize();
    this.draw();
    const error = gl.getError();
    if (error) throw new Error(`Drawing the town failed (${error})`);
  }
}

/** The lamps that light the snow as it falls, and how strongly. */
const SHINING: { light: Light; power: number }[] = [
  { light: "pagoda", power: 0.0058 }, { light: "lotus", power: 0.017 }, { light: "stoned", power: 0.019 },
  { light: "wave", power: 0.0085 }, { light: "moon", power: 0.0062 }, { light: "tree", power: 0.0066 },
];
