import {
  SAMPLES, formFromName, profile, type Form,
} from "../../lib/form/form.ts";
import {
  approach, clamp, invert, lookAt, mix, multiply, normalize, perspective, project,
  smoothstep, cross, sub, type Mat4, type Vec3,
} from "../../lib/form/math.ts";
import { FOV, LIFT, MM, NIGHT, distanceFor } from "../../lib/form/scene.ts";
import { MOVING, Sharpness, TURNING } from "./pace.ts";
import {
  LAMP_VERTEX, ROOM_FRAGMENT, ROOM_VERTEX, SOLID_FRAGMENT, SOLID_VERTEX,
  SPRITE_FRAGMENT, SPRITE_VERTEX, lampFragment,
} from "./shaders.ts";
import { CROWD_ANGLE, storyAt, type Shot } from "./story.ts";

const TAU = Math.PI * 2;
const FAR_LIGHTS = 900;
/** How many of the nearest lamps in the field carry a name tag. */
const TAGS = 16;
/** The room the nozzle takes to fade out below the words, in CSS pixels. */
const FADE = 28;

export type Layout = {
  /** Where the lamp stands on screen, in half-screen units from the centre. */
  shiftX: number;
  shiftY: number;
  /** How much of the screen's height a full-size lamp fills. */
  fill: number;
  /** Narrow screens keep the lamp central in every shot. */
  narrow: boolean;
  /** A phone held sideways: the horizon drops to leave the words some sky. */
  low: boolean;
};

export type LetterMark = {
  char: string;
  /** 0 closed – 1 open. */
  open: number;
  /** The ring's right and left edge and its height, in CSS pixels. */
  x: number;
  left: number;
  y: number;
  /** 0–1: appears as its ring is printed. */
  shown: number;
};

export type NameTag = { name: string; x: number; y: number; shown: number };

export type Frame = {
  marks: LetterMark[];
  /** Name tags for the closest lamps in the field. */
  tags: NameTag[];
  /** 0–1 how brightly the lamp is lit right now. */
  light: number;
  story: number;
};

type Options = {
  /** Names that light up around the visitor's lamp in the last chapter. */
  crowd: string[];
  reducedMotion: boolean;
  onFrame: (frame: Frame) => void;
  onLost: () => void;
};

type Program = { id: WebGLProgram; settings: Map<string, WebGLUniformLocation | null>; at: (name: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
type Crowd = {
  count: number;
  /** The first few stand closest to the camera and get a finer mesh. */
  near: number;
  place: Float32Array;
  shape: Float32Array;
  fold: Float32Array;
  feet: Float32Array;
  pucks: Float32Array;
  /** Distance from the visitor's lamp: the order they light up in. */
  reach: Float32Array;
  /** Lights too far off to need a lamp: x, z, distance, brightness. */
  far: Float32Array;
};

/** A phone: smaller lamps, so coarser meshes will do. */
const isSmall = () => Math.min(window.innerWidth, window.innerHeight) < 600;

/**
 * Remote desktops and the like have no graphics chip, and the processor stands
 * in for it: a frozen page, then a few frames a second. One still picture is
 * the better lamp there.
 */
function drawnByProcessor(gl: WebGL2RenderingContext): boolean {
  let name = String(gl.getParameter(gl.RENDERER));
  // Firefox says outright, and complains when asked the other way.
  const more = name === "WebKit WebGL" && gl.getExtension("WEBGL_debug_renderer_info");
  if (more) name = String(gl.getParameter(more.UNMASKED_RENDERER_WEBGL));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

export class Stage {
  private gl: WebGL2RenderingContext;
  private programs: { lamp: Program; crowd: Program; room: Program; solid: Program; sprite: Program };
  private forms!: WebGLTexture;
  private lampMesh!: Mesh;
  private crowdNear!: Mesh;
  private crowdFar!: Mesh;
  private puck!: Mesh;
  private nozzle!: Mesh;
  private roomVao!: WebGLVertexArrayObject;
  private spriteVao!: WebGLVertexArrayObject;
  private buffers: Record<string, WebGLBuffer> = {};

  private width = 1;
  private height = 1;
  private dpr = 1;
  private sharpness = new Sharpness();
  private layout: Layout = { shiftX: 0, shiftY: 0, fill: 0.6, narrow: false, low: false };
  /** Where the lamp stands now, on its way to where the layout wants it. */
  private stand = { shiftX: 0, shiftY: 0, fill: 0.6 };
  /** Where the words above it end, in CSS pixels from the top, and where they're going to. */
  private ceiling = 0;
  private ceilingTo = 0;

  // The lamp being shown, easing toward the lamp being asked for.
  private target: Form = formFromName("");
  private radii = new Float32Array(SAMPLES).fill(30);
  private shape = { height: 100, twist: 0, foldA: 0, foldB: 0, pleats: 20 };
  /** How many letters have been printed; fractional while the nozzle works. */
  private printed = 0;
  private light = 0;
  private settled = 0;
  private lift = 1;
  private nozzleAngle = 0;
  private clearing = false;

  private spin = 0;
  private spinSpeed = 0;
  private dragging = false;
  private still = false;
  private tagShown = new Float32Array(TAGS);
  private tilt = { x: 0, y: 0, tx: 0, ty: 0 };

  private storyTarget = 0;
  private story = 0;

  private crowdForms: Form[] = [];
  private crowdData: Crowd | null = null;

  private raf = 0;
  private running = false;
  private last = 0;
  private dead = false;

  /**
   * Shaders are built away from the page's own thread where the browser knows
   * how, so nothing stutters while they are.
   */
  static async create(canvas: HTMLCanvasElement, options: Options): Promise<Stage> {
    const stage = new Stage(canvas, options);
    const { gl } = stage;
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    if (parallel) {
      const waiting = Object.values(stage.programs);
      const enough = performance.now() + 5000;
      while (
        performance.now() < enough && !stage.dead &&
        !waiting.every(({ id }) => gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR))
      ) await new Promise((next) => setTimeout(next, 16));
    }
    try {
      stage.build();
    } catch (error) {
      stage.dispose();
      throw error;
    }
    return stage;
  }

  private constructor(private canvas: HTMLCanvasElement, private options: Options) {
    const gl = canvas.getContext("webgl2", {
      alpha: false, antialias: true, depth: true, stencil: false, powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 is not available");
    if (drawnByProcessor(gl)) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      throw new Error("There is no graphics chip here");
    }
    this.gl = gl;
    canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.programs = {
      lamp: this.program(LAMP_VERTEX, lampFragment(false)),
      crowd: this.program(LAMP_VERTEX, lampFragment(true)),
      room: this.program(ROOM_VERTEX, ROOM_FRAGMENT),
      solid: this.program(SOLID_VERTEX, SOLID_FRAGMENT),
      sprite: this.program(SPRITE_VERTEX, SPRITE_FRAGMENT),
    };
  }

  // ------------------------------------------------------------ public API

  /** Ask for a name's lamp. Letters already printed stay; new ones print on top. */
  setName(name: string, how: "print" | "instant" = "print") {
    const next = formFromName(name);
    if (how === "instant") {
      this.target = next;
      this.adopt(1);
      this.shape.pleats = next.pleats;
      this.printed = next.letters.length;
      this.settled = 1;
      this.light = 1;
      this.lift = 1;
      return;
    }
    // A different first letter folds differently: start the print again.
    const sameFold = next.pleats === this.shape.pleats || next.letters.length === 0;
    this.target = next;
    if (!sameFold && this.printed > 0.02) this.clearing = true;
    else if (!sameFold) this.shape.pleats = next.pleats;
    this.settled = 0;
  }

  setStory(t: number) {
    this.storyTarget = t;
  }

  setLayout(layout: Layout, walk = false) {
    this.layout = layout;
    if (!walk || this.options.reducedMotion) {
      this.stand = { shiftX: layout.shiftX, shiftY: layout.shiftY, fill: layout.fill };
    }
  }

  /** The nozzle never goes above this, so it's never behind anyone's name. */
  setCeiling(y: number) {
    this.ceilingTo = y;
    if (this.options.reducedMotion || !this.last) this.ceiling = y;
  }

  resize(width: number, height: number, dpr: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = dpr;
    this.applySize();
  }

  /** Pointer position over the stage, −1…1 each way: a slight change of angle. */
  look(x: number, y: number) {
    this.tilt.tx = x;
    this.tilt.ty = y;
  }

  grab() { this.dragging = true; this.spinSpeed = 0; }
  turn(radians: number, dt: number) {
    this.spin += radians;
    this.spinSpeed = mix(this.spinSpeed, radians / Math.max(dt, 1 / 120), 0.4);
  }
  release() { this.dragging = false; }

  start() {
    if (this.running || this.dead) return;
    this.running = true;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Stops the lamp turning by itself. Everything else still responds. */
  setStill(still: boolean) { this.still = still; }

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
    this.dead = true;
    this.options.onLost();
  };

  private tick = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    // A lamp that is only turning slowly doesn't need every frame.
    const busy = this.sharpness.trying || this.busy();
    if (this.last && now - this.last < (busy ? MOVING : TURNING)) return;
    // In real time, down to ten frames a second.
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60;
    if (this.last && busy && this.sharpness.took(now - this.last)) this.applySize();
    this.last = now;
    this.update(dt);
    this.draw();
    this.gather();
  };

  /** Anything moving besides the slow turn? */
  private busy(): boolean {
    return (
      this.dragging || this.clearing || this.printed !== this.target.letters.length ||
      this.story !== this.storyTarget || Math.abs(this.spinSpeed) > 0.12 ||
      (this.light > 0.01 && this.light < 0.99) ||
      Math.abs(this.stand.fill - this.layout.fill) + Math.abs(this.stand.shiftY - this.layout.shiftY) > 0.002 ||
      Math.abs(this.tilt.x - this.tilt.tx) + Math.abs(this.tilt.y - this.tilt.ty) > 0.01
    );
  }

  private applySize() {
    const scale = this.dpr * this.sharpness.share;
    const w = Math.max(1, Math.round(this.width * scale));
    const h = Math.max(1, Math.round(this.height * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private adopt(t: number) {
    const { target, radii, shape } = this;
    if (target.letters.length === 0) return;
    for (let i = 0; i < SAMPLES; i++) radii[i] = mix(radii[i], target.radii[i], t);
    shape.height = mix(shape.height, target.height, t);
    shape.twist = mix(shape.twist, target.twist, t);
    shape.foldA = mix(shape.foldA, target.foldA, t);
    shape.foldB = mix(shape.foldB, target.foldB, t);
  }

  private update(dt: number) {
    const letters = this.target.letters.length;

    if (this.clearing) {
      this.printed = Math.max(0, this.printed - dt * Math.max(7, this.printed * 9));
      if (this.printed === 0) {
        this.clearing = false;
        this.shape.pleats = this.target.pleats;
        this.adopt(1);
      }
    } else {
      this.adopt(this.printed < 0.05 ? 1 : 1 - Math.exp(-9 * dt));
      if (this.printed < letters) {
        const behind = letters - this.printed;
        const speed = 2.1 + Math.max(0, behind - 2) * 1.1;
        this.printed = Math.min(letters, this.printed + speed * dt);
      } else if (this.printed > letters) {
        this.printed = Math.max(letters, this.printed - dt * Math.max(5, (this.printed - letters) * 8));
      }
    }

    const working = !this.clearing && letters > 0 && this.printed < letters;
    // Circling slowly over an empty table, it looks like it's waiting for you.
    const waiting = letters === 0 && this.printed < 0.02;
    this.nozzleAngle += dt * TAU * (working ? 1.45 : waiting ? 0.09 : 0.5);
    this.settled = working || letters === 0 || this.clearing ? 0 : this.settled + dt;
    this.lift = working ? approach(this.lift, 0, 14, dt) : waiting ? approach(this.lift, 0.05, 5, dt) : Math.min(6, this.lift + dt * (0.3 + this.lift * 3));

    const wantLight = this.settled > 0.22 ? 1 : 0;
    this.light = wantLight > this.light
      ? Math.min(1, this.light + dt * (0.35 + this.light * 1.5))
      : approach(this.light, wantLight, 7, dt);

    this.story = this.options.reducedMotion ? this.storyTarget : approach(this.story, this.storyTarget, 7.5, dt);
    if (Math.abs(this.story - this.storyTarget) < 0.0004) this.story = this.storyTarget;

    if (!this.dragging) {
      const pace = this.still || this.options.reducedMotion ? 0 : 0.07;
      this.spinSpeed = approach(this.spinSpeed, pace, 1.6, dt);
      if (Math.abs(this.spinSpeed - pace) < 0.002) this.spinSpeed = pace;
      this.spin += this.spinSpeed * dt;
    }
    const { stand, layout } = this;
    stand.shiftX = approach(stand.shiftX, layout.shiftX, 9, dt);
    stand.shiftY = approach(stand.shiftY, layout.shiftY, 9, dt);
    stand.fill = approach(stand.fill, layout.fill, 9, dt);
    this.ceiling = approach(this.ceiling, this.ceilingTo, 12, dt);
    this.tilt.x = approach(this.tilt.x, this.tilt.tx, 3, dt);
    this.tilt.y = approach(this.tilt.y, this.tilt.ty, 3, dt);
  }

  // ----------------------------------------------------------------- draw

  private draw() {
    const { gl, layout, stand, shape } = this;
    const shot: Shot = storyAt(this.story, layout.narrow, layout.low);
    const letters = Math.max(1, this.target.letters.length);
    const liveFraction = clamp(this.printed / letters);

    // In the "one line" chapter the scroll holds the print instead of the typing.
    const storyPrint = shot.print;
    const fraction = Math.min(liveFraction, storyPrint);
    const printedMm = fraction >= 0.9999 ? shape.height + 50 : fraction * shape.height;
    const edgeMm = Math.min(printedMm, shape.height);
    const light = this.light * shot.light;
    const scrubbed = storyPrint < 0.9999;
    const step = scrubbed ? shot.step : mix(5.2, 1.2, smoothstep(0.86, 1, fraction));

    // ---- camera
    const aspect = this.width / this.height;
    const fullDistance = distanceFor(stand.fill);
    const nozzleAngle = scrubbed ? shot.nozzle : this.nozzleAngle;
    const spin = this.spin * (1 - shot.still);
    const tipAngle = nozzleAngle + spin;
    const tipR = this.radiusAt(nozzleAngle, clamp(fraction)) * MM;
    const azimuth = shot.azimuth + this.tilt.x * 0.10 * shot.parallax;
    const elevation = shot.elevation + this.tilt.y * -0.045 * shot.parallax;
    // Up close, the camera follows the nozzle round the wall.
    const target: Vec3 = [
      mix(0, Math.cos(tipAngle) * tipR * shot.follow, shot.close),
      mix(shot.targetY, LIFT + edgeMm * MM + shot.closeY, shot.close),
      mix(0, Math.sin(tipAngle) * tipR, shot.close),
    ];
    const distance = Math.exp(mix(Math.log(fullDistance * shot.distance), Math.log(shot.closeDistance), shot.close));
    const eye: Vec3 = [
      target[0] + Math.sin(azimuth) * Math.cos(elevation) * distance,
      Math.max(0.05, target[1] + Math.sin(elevation) * distance),
      target[2] + Math.cos(azimuth) * Math.cos(elevation) * distance,
    ];
    const shiftX = stand.shiftX * shot.shift;
    const shiftY = stand.shiftY * shot.shift + shot.lower;
    const projection = perspective(FOV, aspect, Math.max(0.02, distance * 0.12), 60, shiftX, shiftY);
    const viewProj = multiply(projection, lookAt(eye, target));
    const inverse = invert(viewProj);

    // ---- nozzle
    const drawing = scrubbed ? 1 : 1 - smoothstep(0, 0.35, this.lift);
    const tipLift = scrubbed ? shot.nozzleLift : this.lift * 1.1;
    const tip: Vec3 = [Math.cos(tipAngle) * tipR, LIFT + edgeMm * MM + tipLift, Math.sin(tipAngle) * tipR];
    const heat = drawing * (scrubbed ? shot.heat : 1) * (edgeMm > 0 ? 1 : 0.6);
    const work = (scrubbed ? shot.work : mix(1, 0.02, this.light)) * shot.room;

    // ---- frame
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);

    this.uploadMainForm();
    const night = NIGHT;
    const exposure = 1.0;

    // The room and the table
    const room = this.programs.room;
    gl.useProgram(room.id);
    gl.uniform1i(room.at("uForms"), 0);
    gl.uniformMatrix4fv(room.at("uUnproject"), false, inverse);
    gl.uniform3fv(room.at("uEye"), eye);
    gl.uniform3fv(room.at("uNight"), night);
    gl.uniform1f(room.at("uExposure"), exposure);
    gl.uniform1f(room.at("uWork"), work);
    gl.uniform4f(room.at("uMain"), shape.height, light, fraction, spin);
    gl.uniform4f(room.at("uMainFold"), shape.pleats, shape.twist, profile({ radii: this.radii }, 0).r, shot.air);
    gl.uniform4f(room.at("uTip"), tip[0], Math.max(tip[1], 0.02), tip[2], heat);
    gl.bindVertexArray(this.roomVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const crowd = this.crowdData;
    const crowdLight = shot.crowd;
    if (crowd && crowdLight > 0.001) this.lightCrowd(crowd, shot);

    const right = normalize(cross([0, 1, 0], sub(eye, target)));
    const up = normalize(cross(sub(eye, target), right));
    const fog = shot.fog;

    if (crowd && crowdLight > 0.001) {
      this.drawSprites(viewProj, right, up, eye, fog, "pool");
    }

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // Bases
    const solid = this.programs.solid;
    gl.useProgram(solid.id);
    gl.uniformMatrix4fv(solid.at("uViewProj"), false, viewProj);
    gl.uniform3fv(solid.at("uEye"), eye);
    gl.uniform3fv(solid.at("uNight"), night);
    gl.uniform1f(solid.at("uExposure"), exposure);
    gl.uniform1f(solid.at("uWork"), work);
    gl.uniform1f(solid.at("uFog"), fog);
    gl.uniform1f(solid.at("uReach"), 0.012 + distance * (layout.narrow ? 0.034 : 0.09));
    const pixels = this.canvas.height / this.height;
    gl.uniform2f(solid.at("uCeiling"), this.canvas.height - this.ceiling * pixels, FADE * pixels);
    gl.uniform4f(solid.at("uTip"), tip[0], tip[1], tip[2], heat);
    gl.uniform3f(solid.at("uTint"), 0.030, 0.031, 0.036);
    gl.uniform1f(solid.at("uMetal"), 0);
    gl.uniform1f(solid.at("uScaleRadius"), 1);
    gl.uniform3f(solid.at("uOffset"), 0, 0, 0);
    const footR = profile({ radii: this.radii }, 0).r * MM * 0.86;
    this.solidInstances(0, 0, footR, light);
    gl.bindVertexArray(this.puck.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.puck.count, gl.UNSIGNED_SHORT, 0, 1);
    if (crowd && crowdLight > 0.001) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.solid);
      gl.bufferData(gl.ARRAY_BUFFER, crowd.pucks, gl.DYNAMIC_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES, this.puck.count, gl.UNSIGNED_SHORT, 0, crowd.count);
    }

    // The visitor's lamp
    if (fraction > 0) {
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const lamp = this.programs.lamp;
      this.useLamp(lamp, viewProj, eye, night, exposure, fog);
      gl.uniform1f(lamp.at("uWork"), work);
      gl.uniform4f(lamp.at("uPrint"), printedMm, step, nozzleAngle, heat);
      gl.uniform4f(lamp.at("uTip"), tip[0], tip[1], tip[2], heat);
      gl.uniform2f(lamp.at("uCool"), scrubbed ? shot.coolAlong : 85, scrubbed ? shot.coolDown : 4.2);
      this.lampInstance(0, 0, spin, light);
      gl.bindVertexArray(this.lampMesh.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, this.lampMesh.count, gl.UNSIGNED_INT, 0, 1);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }

    // Everyone else's
    if (crowd && crowdLight > 0.001) {
      const p = this.programs.crowd;
      this.useLamp(p, viewProj, eye, night, exposure, fog);
      gl.bindVertexArray(this.crowdNear.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, this.crowdNear.count, gl.UNSIGNED_INT, 0, crowd.near);
      gl.bindVertexArray(this.crowdFar.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, this.crowdFar.count, gl.UNSIGNED_INT, 0, crowd.count - crowd.near);
    }

    // The nozzle, once everything it could fade into is there
    if (scrubbed ? shot.nozzleShown > 0.01 : tipLift < 4 && this.story < 1.2) {
      gl.useProgram(solid.id);
      gl.uniform3f(solid.at("uTint"), 0.86, 0.56, 0.26);
      gl.uniform1f(solid.at("uMetal"), 1);
      gl.uniform1f(solid.at("uScaleRadius"), 0);
      gl.uniform3f(solid.at("uOffset"), 0, tip[1] + 0.002, 0);
      this.solidInstances(tip[0], tip[2], 1, 0);
      gl.bindVertexArray(this.nozzle.vao);
      // Only its depth first, or its far side would show through the near one.
      gl.colorMask(false, false, false, false);
      gl.drawElementsInstanced(gl.TRIANGLES, this.nozzle.count, gl.UNSIGNED_SHORT, 0, 1);
      gl.colorMask(true, true, true, true);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawElementsInstanced(gl.TRIANGLES, this.nozzle.count, gl.UNSIGNED_SHORT, 0, 1);
      gl.disable(gl.BLEND);
    }

    // Light that hangs in the air
    gl.depthMask(false);
    if (crowd && crowdLight > 0.001) this.drawSprites(viewProj, right, up, eye, fog, "far");
    gl.disable(gl.DEPTH_TEST);
    if (crowd && crowdLight > 0.001) this.drawSprites(viewProj, right, up, eye, fog, "halo");
    const tipY = (0.5 - project(viewProj, tip).y * 0.5) * this.height;
    const glow = heat * smoothstep(0, FADE, tipY - this.ceiling);
    if (glow > 0.01) this.drawTip(viewProj, right, up, eye, tip, glow, distance);
    gl.bindVertexArray(null);

    this.report(viewProj, eye, target, light, fraction, crowdLight);
  }

  /** Lamp radius in mm at the lamp's own angle θ, pleats included. */
  private radiusAt(theta: number, h: number): number {
    const { shape } = this;
    const { r } = profile({ radii: this.radii }, h);
    const fold = Math.max(0, shape.foldA * r - shape.foldB * r * r);
    const phase = shape.pleats * (theta + shape.twist * h);
    return r + fold * (Math.cos(phase) - 0.16 * Math.cos(2 * phase));
  }

  private report(vp: Mat4, eye: Vec3, target: Vec3, light: number, fraction: number, crowd: number) {
    const side = normalize(cross([0, 1, 0], sub(eye, target)));
    const toScreen = (p: Vec3) => {
      const s = project(vp, p);
      return { x: (s.x * 0.5 + 0.5) * this.width, y: (0.5 - s.y * 0.5) * this.height, visible: s.visible };
    };
    const marks: LetterMark[] = [];
    if (this.story < 1.6) {
      for (const letter of this.target.letters) {
        const r = profile({ radii: this.radii }, letter.at).r * MM * 1.02;
        const y = LIFT + letter.at * this.shape.height * MM;
        const right = toScreen([side[0] * r, y, side[2] * r]);
        marks.push({
          char: letter.char,
          open: letter.open,
          x: right.x,
          left: toScreen([-side[0] * r, y, -side[2] * r]).x,
          y: right.y,
          shown: smoothstep(letter.at - 0.03, letter.at + 0.03, fraction),
        });
      }
    }
    const tags: NameTag[] = [];
    const data = this.crowdData;
    if (data && crowd > 0.01) {
      // What each nearby lamp covers on screen, so a tag never shows through
      // a lamp that stands in front of it.
      const covers = [];
      const around = Math.min(data.count, 60);
      for (let i = -1; i < around; i++) {
        const x = i < 0 ? 0 : data.place[i * 4], z = i < 0 ? 0 : data.place[i * 4 + 1];
        const high = (i < 0 ? this.shape.height : data.shape[i * 4]) * MM + LIFT;
        const foot = toScreen([x, 0, z]), rim = toScreen([x, high, z]);
        const wide = toScreen([x + side[0] * 0.66, high / 2, z + side[2] * 0.66]);
        if (foot.visible) {
          covers.push({ i, near: Math.hypot(eye[0] - x, eye[2] - z), x: foot.x, half: Math.abs(wide.x - foot.x), top: rim.y, bottom: foot.y });
        }
      }
      // Just in front of each foot, toward the camera.
      const front = normalize([eye[0], 0, eye[2]]);
      for (let i = 0; i < TAGS; i++) {
        const x = data.place[i * 4], z = data.place[i * 4 + 1], r = data.feet[i] * MM + 0.16;
        const s = toScreen([x + front[0] * r, 0, z + front[2] * r]);
        const near = Math.hypot(eye[0] - x, eye[2] - z);
        const clear = s.visible && s.x > 28 && s.x < this.width - 28 && s.y < this.height - 34 &&
          !covers.some((c) => c.i !== i && c.near < near && Math.abs(c.x - s.x) < c.half + 12 && s.y + 20 > c.top && s.y < c.bottom);
        this.tagShown[i] += ((clear ? 1 : 0) - this.tagShown[i]) * 0.12;
        tags.push({ name: this.options.crowd[i], x: s.x, y: s.y, shown: this.tagShown[i] * Math.min(1, data.place[i * 4 + 3]) });
      }
    }
    this.options.onFrame({ marks, tags, light, story: this.story });
  }

  // ------------------------------------------------------------- the crowd

  private lightCrowd(crowd: Crowd, shot: Shot) {
    const { gl } = this;
    // Light spreads outward from the visitor's lamp, one ring after another.
    const front = shot.crowd * shot.crowd * 74;
    const feet = new Float32Array(crowd.count * 4);
    const pools = new Float32Array(crowd.count * 8);
    const halos = new Float32Array(crowd.count * 8);
    const distant = new Float32Array(FAR_LIGHTS * 8);
    for (let i = 0; i < crowd.count; i++) {
      const reach = crowd.reach[i];
      const on = smoothstep(reach, reach + 2.2, front);
      crowd.place[i * 4 + 3] = on * crowd.fold[i * 4 + 3];
      const x = crowd.place[i * 4], z = crowd.place[i * 4 + 1];
      const high = crowd.shape[i * 4] * MM;
      const b = on * crowd.fold[i * 4 + 3];
      feet.set([x, z, crowd.feet[i] * MM * 0.86, b], i * 4);
      pools.set([x, 0.001, z, 4.2, 1.0, 0.58, 0.25, b * 1.05], i * 8);
      halos.set([x, LIFT + high * 0.42, z, 1.9, 1.0, 0.60, 0.27, b * 0.075], i * 8);
    }
    for (let i = 0; i < FAR_LIGHTS; i++) {
      const [x, z, reach, bright] = crowd.far.subarray(i * 4, i * 4 + 4);
      const on = smoothstep(reach, reach + 6, front) * bright;
      distant.set([x, 0.7, z, 0.5 + reach * 0.004, 1.0, 0.64, 0.32, on * 1.5], i * 8);
    }
    crowd.pucks = feet;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.crowdPlace);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, crowd.place);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.pool);
    gl.bufferData(gl.ARRAY_BUFFER, pools, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.halo);
    gl.bufferData(gl.ARRAY_BUFFER, halos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.far);
    gl.bufferData(gl.ARRAY_BUFFER, distant, gl.DYNAMIC_DRAW);
  }

  private drawSprites(vp: Mat4, right: Vec3, up: Vec3, eye: Vec3, fog: number, which: "pool" | "halo" | "far") {
    const { gl, crowdData } = this;
    if (!crowdData) return;
    this.beginSprites(vp, right, up, eye, fog, which === "pool" ? 1 : 0, which === "pool" ? 44 : 7);
    this.pointSprites(this.buffers[which]);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, which === "far" ? FAR_LIGHTS : crowdData.count);
    gl.disable(gl.BLEND);
  }

  private drawTip(vp: Mat4, right: Vec3, up: Vec3, eye: Vec3, tip: Vec3, glow: number, distance: number) {
    const { gl } = this;
    this.beginSprites(vp, right, up, eye, 0, 0, 60);
    const size = 0.035 + distance * 0.032;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.tip);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([tip[0], tip[1], tip[2], size, 1.0, 0.62, 0.30, glow * 0.85]), gl.DYNAMIC_DRAW);
    this.pointSprites(this.buffers.tip);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    gl.disable(gl.BLEND);
  }

  private beginSprites(vp: Mat4, right: Vec3, up: Vec3, eye: Vec3, fog: number, flat: number, sharp: number) {
    const { gl } = this;
    const p = this.programs.sprite;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(p.id);
    gl.uniformMatrix4fv(p.at("uViewProj"), false, vp);
    gl.uniform3fv(p.at("uRight"), right);
    gl.uniform3fv(p.at("uUp"), up);
    gl.uniform3fv(p.at("uEye"), eye);
    gl.uniform1f(p.at("uFog"), fog);
    gl.uniform1f(p.at("uFlat"), flat);
    gl.uniform1f(p.at("uSharp"), sharp);
    gl.bindVertexArray(this.spriteVao);
  }

  private pointSprites(buffer: WebGLBuffer) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
  }

  // ------------------------------------------------------------- plumbing

  private useLamp(p: Program, vp: Mat4, eye: Vec3, night: Vec3, exposure: number, fog: number) {
    const { gl } = this;
    gl.useProgram(p.id);
    gl.uniform1i(p.at("uForms"), 0);
    gl.uniformMatrix4fv(p.at("uViewProj"), false, vp);
    gl.uniform3fv(p.at("uEye"), eye);
    gl.uniform3fv(p.at("uNight"), night);
    gl.uniform1f(p.at("uExposure"), exposure);
    gl.uniform1f(p.at("uFog"), fog);
  }

  private lampInstance(x: number, z: number, spin: number, light: number) {
    const { gl, shape } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.main);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      x, z, spin, light, shape.height, shape.pleats, shape.twist, 0, shape.foldA, shape.foldB, 0.12, 1,
    ]), gl.DYNAMIC_DRAW);
  }

  private solidInstances(x: number, z: number, radius: number, light: number) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.solid);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x, z, radius, light]), gl.DYNAMIC_DRAW);
  }

  private uploadMainForm() {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.forms);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SAMPLES, 1, gl.RED, gl.FLOAT, this.radii);
  }

  private program(vertex: string, fragment: string): Program {
    const { gl } = this;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex);
    const fs = compile(gl.FRAGMENT_SHADER, fragment);
    const id = gl.createProgram()!;
    gl.attachShader(id, vs);
    gl.attachShader(id, fs);
    gl.linkProgram(id);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    const settings: Program["settings"] = new Map();
    return { id, settings, at: (name) => settings.get(name) ?? null };
  }

  private build() {
    const { gl } = this;
    for (const [name, { id, settings }] of Object.entries(this.programs)) {
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(`Shader "${name}" failed to build: ${gl.getProgramInfoLog(id)}`);
      // Find every setting now: once there's something to draw, the page would
      // have to wait for it before getting an answer.
      for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
        const setting = gl.getActiveUniform(id, i)!.name;
        settings.set(setting, gl.getUniformLocation(id, setting));
      }
    }
    for (const name of ["main", "solid", "tip", "crowdPlace", "crowdShape", "crowdFold", "pool", "halo", "far"]) {
      this.buffers[name] = gl.createBuffer()!;
    }

    // One row of radius knots per lamp; row 0 is the visitor's.
    const lamps = this.options.crowd.length + 1;
    this.forms = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.forms);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, SAMPLES, lamps, 0, gl.RED, gl.FLOAT, new Float32Array(SAMPLES * lamps).fill(30));
    for (const [key, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D, key, value);

    const small = isSmall();
    this.lampMesh = this.grid(small ? 260 : 390, small ? 90 : 140, () => this.lampAttributes(this.buffers.main, 0));
    this.puck = this.join([[[[0, 0.004], [0.975, 0.004], [0.993, 0.008], [1, 0.016], [1, 0.050], [0.993, 0.057], [0.975, 0.061], [0, 0.061]], 96]]);
    // A real 0.4 mm brass nozzle: cone, hexagon, threaded neck, then the tube.
    this.nozzle = this.join([
      [[[0, 0], [0.0050, 0], [0.0058, 0.0010], [0.0225, 0.0255], [0.0240, 0.0270]], 48],
      [[[0.0240, 0.0270], [0.0350, 0.0290], [0.0370, 0.0310], [0.0370, 0.0560], [0.0350, 0.0580], [0.0190, 0.0590]], 6],
      [[[0.0190, 0.0590], [0.0190, 0.0760], [0.0140, 0.0775], [0.0140, 4]], 48],
    ]);
    this.roomVao = gl.createVertexArray()!;

    this.spriteVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const at of [1, 2]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribDivisor(at, 1);
    }
    gl.bindVertexArray(null);
    gl.clearDepth(1);
    gl.depthFunc(gl.LEQUAL);
  }

  /**
   * Everyone else's lamps only show at the end of the story, and working them
   * out takes a while, so it's done a few at a time once the first one is up.
   */
  private gather() {
    const { crowdForms, options: { crowd } } = this;
    if (this.crowdData || crowd.length === 0) return;
    const enough = this.storyTarget > 4 ? Infinity : performance.now() + 3;
    while (crowdForms.length < crowd.length && performance.now() < enough) {
      crowdForms.push(formFromName(crowd[crowdForms.length]));
    }
    if (crowdForms.length === crowd.length) this.buildCrowd(crowdForms);
  }

  private buildCrowd(forms: Form[]) {
    const { gl } = this;
    const small = isSmall();
    const count = forms.length;
    const radii = new Float32Array(SAMPLES * count);
    forms.forEach((form, i) => radii.set(form.radii, SAMPLES * i));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.forms);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 1, SAMPLES, count, gl.RED, gl.FLOAT, radii);
    const place = new Float32Array(count * 4);
    const shape = new Float32Array(count * 4);
    const fold = new Float32Array(count * 4);
    const reach = new Float32Array(count);
    const feet = new Float32Array(count);
    // A sunflower's spacing: even, never in rows, nobody touching. Nobody
    // stands between the visitor's lamp and the camera either.
    const golden = Math.PI * (3 - Math.sqrt(5));
    const spot = (n: number) => {
      const radius = 1.72 * Math.sqrt(n);
      const angle = n * golden + 0.6;
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      const ahead = x * Math.sin(CROWD_ANGLE) + z * Math.cos(CROWD_ANGLE);
      const aside = Math.abs(x * Math.cos(CROWD_ANGLE) - z * Math.sin(CROWD_ANGLE));
      return { x, z, radius, blocks: ahead > 0 && aside < 1.35 + ahead * 0.02 };
    };
    let n = 1.6;
    for (let i = 0; i < count; i++) {
      let at = spot(n++);
      while (at.blocks) at = spot(n++);
      const { x, z, radius } = at;
      const wobble = Math.sin(i * 12.9898) * 0.5;
      const f = forms[i];
      place.set([x, z, wobble * 6, 0], i * 4);
      shape.set([f.height, f.pleats, f.twist, i + 1], i * 4);
      fold.set([f.foldA, f.foldB, 0.12 + 0.5 * Math.abs(Math.sin(i * 78.233)), 0.80 + 0.30 * Math.abs(Math.sin(i * 39.42))], i * 4);
      reach[i] = radius + wobble * 1.6;
      feet[i] = profile(f, 0).r;
    }
    // Past the last lamp, points of light carry on to the horizon.
    const far = new Float32Array(FAR_LIGHTS * 4);
    for (let i = 0; i < FAR_LIGHTS; i++) {
      const radius = 1.72 * Math.sqrt(n) * (1 + (0.55 * i) / FAR_LIGHTS);
      const angle = n++ * golden + 0.6;
      far.set([Math.cos(angle) * radius, Math.sin(angle) * radius, radius, 0.55 + 0.45 * Math.abs(Math.sin(i * 7.7))], i * 4);
    }
    const near = Math.min(count, 18);
    this.crowdData = { place, shape, fold, count, near, reach, feet, far, pucks: new Float32Array(count * 4) };
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.crowdPlace);
    gl.bufferData(gl.ARRAY_BUFFER, place, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.crowdShape);
    gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.crowdFold);
    gl.bufferData(gl.ARRAY_BUFFER, fold, gl.STATIC_DRAW);
    this.crowdNear = this.grid(small ? 120 : 180, small ? 30 : 44, () => this.crowdAttributes(0));
    this.crowdFar = this.grid(small ? 64 : 96, small ? 16 : 24, () => this.crowdAttributes(near));
  }

  private lampAttributes(buffer: WebGLBuffer, offset: number) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 48, offset + i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
  }

  private crowdAttributes(first: number) {
    const { gl } = this;
    [this.buffers.crowdPlace, this.buffers.crowdShape, this.buffers.crowdFold].forEach((buffer, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 16, first * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    });
  }

  private grid(columns: number, rows: number, instances: () => void): Mesh {
    const { gl } = this;
    const points = new Float32Array((columns + 1) * (rows + 1) * 2);
    let p = 0;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        points[p++] = i / columns;
        points[p++] = j / rows;
      }
    }
    const index = new Uint32Array(columns * rows * 6);
    let q = 0;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const a = j * (columns + 1) + i, b = a + 1, c = a + columns + 1, d = c + 1;
        index.set([a, c, b, b, c, d], q);
        q += 6;
      }
    }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    instances();
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  }

  /**
   * Spin outlines of [radius, height] round the axis and join them into one
   * mesh. Edges along the outline stay crisp; few sides give flat faces.
   */
  private join(parts: [outline: [number, number][], around: number][]): Mesh {
    const { gl } = this;
    const data: number[] = [];
    const index: number[] = [];
    for (const [outline, around] of parts) {
      const flat = around < 12;
      for (let s = 0; s < outline.length - 1; s++) {
        const [r0, y0] = outline[s], [r1, y1] = outline[s + 1];
        const length = Math.hypot(r1 - r0, y1 - y0) || 1;
        const nr = (y1 - y0) / length, ny = -(r1 - r0) / length;
        for (let i = 0; i < around; i++) {
          const base = data.length / 6;
          for (const j of [i, i + 1]) {
            const a = (j / around) * TAU, c = Math.cos(a), k = Math.sin(a);
            const facing = flat ? ((i + 0.5) / around) * TAU : a;
            const nx = Math.cos(facing) * nr, nz = Math.sin(facing) * nr;
            data.push(c * r0, y0, k * r0, nx, ny, nz, c * r1, y1, k * r1, nx, ny, nz);
          }
          index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
        }
      }
    }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.solid);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 16, 8);
    gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  }
}

