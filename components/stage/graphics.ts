/** Getting a drawing going on the graphics chip, for every scene on the site. */

export type Program = {
  id: WebGLProgram;
  settings: Map<string, WebGLUniformLocation | null>;
  at: (name: string) => WebGLUniformLocation | null;
};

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

/** Throws where there is no graphics chip to draw with. */
export function openGraphics(canvas: HTMLCanvasElement, attributes: WebGLContextAttributes): WebGL2RenderingContext {
  const gl = canvas.getContext("webgl2", { alpha: false, stencil: false, powerPreference: "high-performance", ...attributes });
  if (!gl) throw new Error("WebGL2 is not available");
  if (drawnByProcessor(gl)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    throw new Error("There is no graphics chip here");
  }
  // Chrome on some phones starts with an error of its own. Any after this is ours.
  for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++) continue;
  return gl;
}

/** Starts building a program. It isn't ready to use until `programsReady` says so. */
export function startProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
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

/**
 * Shaders are built away from the page's own thread where the browser knows
 * how, so nothing stutters while they are.
 */
export async function programsReady(
  gl: WebGL2RenderingContext, programs: Record<string, Program>, wanted: () => boolean,
): Promise<void> {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (!parallel) return;
  const waiting = Object.values(programs);
  const enough = performance.now() + 5000;
  while (
    performance.now() < enough && wanted() &&
    !waiting.every(({ id }) => gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR))
  ) await new Promise((next) => setTimeout(next, 16));
}

/** Throws if any of them failed to build. */
export function finishPrograms(gl: WebGL2RenderingContext, programs: Record<string, Program>): void {
  for (const [name, { id, settings }] of Object.entries(programs)) {
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(`Shader "${name}" failed to build: ${gl.getProgramInfoLog(id)}`);
    // Find every setting now: once there's something to draw, the page would
    // have to wait for it before getting an answer.
    for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const setting = gl.getActiveUniform(id, i)!.name;
      settings.set(setting, gl.getUniformLocation(id, setting));
    }
  }
}
