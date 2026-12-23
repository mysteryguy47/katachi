/**
 * The Christmas town, mixed live from renders that each hold the light of one
 * lamp. Everything here is measured in the renders' own camera, so what is
 * drawn (snow, stars, the tree) stands among what was rendered.
 *
 * "In the picture" means −1…1 each way over the whole render, up being up.
 * "Nearness" is one over the distance: it's what a step aside is worth.
 */

const TOP = `#version 300 es
precision highp float;
precision highp int;
precision mediump sampler2DArray;
`;

const CAMERA = `
uniform vec2 uLens;     // how far a metre reaches in the picture, a metre away
uniform vec2 uShift;
uniform vec4 uFit;      // from the picture to what's on screen: scale, then offset
uniform vec3 uStep;     // the viewer's step aside, and the nearness that stays put

vec2 seen(vec3 p) {
  float n = -1. / p.z;
  return uLens * (p.xy * n - uStep.xy * (n - uStep.z)) - uShift;
}
vec4 onScreen(vec2 at) { return vec4(at * uFit.xy + uFit.zw, 0., 1.); }
`;

/** Hides what stands behind something in the render. */
const HIDDEN = `
uniform sampler2D uNear;
uniform float uNearest;
in vec2 vPicture;
flat in float vNearness;

float shown(float soft) {
  float there = texture(uNear, vec2(.5 + .5 * vPicture.x, .5 - .5 * vPicture.y)).r * uNearest;
  return 1. - smoothstep(soft * .5, soft * 1.5, there - vNearness);
}
`;

/** Covers the screen with one triangle. */
export const COVER_VERTEX = `${TOP}
layout(location = 0) in vec2 aCorner;
out vec2 vAt;
void main() {
  vAt = aCorner;
  gl_Position = vec4(aCorner, 0., 1.);
}`;

/** Splits a render into brightness, and colour at half the size: a third of the memory. */
export const STORE_FRAGMENT = `${TOP}
in vec2 vAt;
uniform sampler2D uRender;
uniform bool uColour;
out vec4 colour;
void main() {
  // The first row stays the first row.
  vec3 c = texture(uRender, .5 + .5 * vAt).rgb;
  float y = dot(c, vec3(.299, .587, .114));
  colour = uColour ? vec4(.564 * (c.b - y) + .5, .713 * (c.r - y) + .5, 0., 1.) : vec4(y);
}`;

/** Adds the lights that are on, and develops the result like a photograph. */
export const mixFragment = (lights: number, windows: number) => `${TOP}
in vec2 vAt;
uniform sampler2DArray uLuma;
uniform sampler2DArray uTint;
uniform float uOn[${lights}];
uniform float uGain[${lights}];
uniform vec3 uWindow[${windows}];   // where each window is, and how lit
uniform vec4 uHeld;                 // the part of the picture wanted: corner, then size
uniform float uAspect;
out vec4 colour;

vec3 light(int i, vec2 uv) {
  float y = textureLod(uLuma, vec3(uv, float(i)), 0.).r;
  vec2 c = textureLod(uTint, vec3(uv, float(i)), 0.).rg - .5;
  vec3 v = clamp(vec3(y + 1.402 * c.y, y - .3441 * c.x - .7141 * c.y, y + 1.772 * c.x), 0., 1.);
  return (exp2(v * 8.9098931) - 1.) / (60. * uGain[i]);
}

/** The little houses share one render, so each spot asks the window nearest to it. */
float windows(vec2 at) {
  float lit = 0., all = 0.;
  for (int i = 0; i < ${windows}; i++) {
    vec2 d = (at - uWindow[i].xy) * vec2(uAspect, 1.);
    float k = 1. / (dot(d, d) + 1e-4);
    k *= k;
    lit += k * uWindow[i].z;
    all += k;
  }
  return lit / all;
}

void main() {
  vec2 at = uHeld.xy + uHeld.zw * (.5 + .5 * vAt);
  vec2 uv = vec2(.5 + .5 * at.x, .5 - .5 * at.y);
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${lights}; i++) {
    float on = uOn[i];
    if (on <= 0.) continue;
    if (i == ${lights - 1}) on *= windows(at);
    sum += on * light(i, uv);
  }
  float peak = max(sum.r, max(sum.g, sum.b));
  // Bright light bleaches a colour a little, very bright light nearly all of it.
  float white = max(pow(clamp((peak - 1.2) / 6., 0., 1.), .9) * .75, pow(clamp((peak - .1) / 2., 0., 1.), .7) * .14);
  vec3 c = (1. - exp(-peak)) * mix(sum / max(peak, 1e-6), vec3(1.), white);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c));
  c = mix(c, c * c * (3. - 2. * c), .26);
  colour = vec4(c, 1.);
}`;

/** The town, seen from a small step aside: near things move more than far ones. */
export const TOWN_FRAGMENT = `${TOP}${CAMERA}
in vec2 vAt;
uniform sampler2D uMixed;
uniform sampler2D uNear;
uniform float uNearest;
uniform vec4 uHeld;
out vec4 colour;

float nearness(vec2 at) { return texture(uNear, vec2(.5 + .5 * at.x, .5 - .5 * at.y)).r * uNearest; }

vec2 meets(vec2 at) {
  vec2 aside = uLens * uStep.xy;
  if (dot(aside, aside) < 1e-9) return at;
  // Look from the nearest thing back, until something is there.
  const int STEPS = 12;
  float stride = uNearest / float(STEPS), short_ = 1e-4;
  for (int i = 1; i <= STEPS; i++) {
    float n = uNearest - stride * float(i);
    float past = nearness(at + aside * (n - uStep.z)) - n;
    if (past >= 0.) return at + aside * (n + stride * past / (past + short_) - uStep.z);
    short_ = -past;
  }
  return at - aside * uStep.z;
}

// Very fine noise, so the dark sky has no bands in it.
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

void main() {
  vec2 from = meets((vAt - uFit.zw) / uFit.xy);
  vec3 c = texture(uMixed, (from - uHeld.xy) / uHeld.zw).rgb;
  colour = vec4(c + (grain(gl_FragCoord.xy) - .5) / 200., 1.);
}`;

/** Points of light: stars, sparks, the bulbs on the tree. */
export const GLINT_VERTEX = `${TOP}${CAMERA}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aPlace;   // in front of the camera, and how big, in half pictures high
layout(location = 2) in vec4 aLight;   // colour, and how much it sparkles
uniform float uAspect;
uniform float uLeast;                  // the smallest that still shows
out vec2 vAt;
out vec2 vPicture;
flat out float vNearness;
flat out vec4 vLight;
void main() {
  float size = max(aPlace.w, uLeast);
  vAt = aCorner;
  vLight = aLight;
  vLight.rgb *= min(1., aPlace.w / uLeast);
  vNearness = -1. / aPlace.z;
  vPicture = seen(aPlace.xyz) + aCorner * size * vec2(1. / uAspect, 1.);
  gl_Position = onScreen(vPicture);
}`;

export const GLINT_FRAGMENT = `${TOP}${HIDDEN}
in vec2 vAt;
flat in vec4 vLight;
out vec4 colour;
void main() {
  float d = length(vAt);
  float edge = max(0., 1. - d);
  vec2 a = abs(vAt);
  float haze = .20 * exp(-d * d * 7.) * edge;
  float rays = exp(-a.x * 58. - a.y * 5.) + exp(-a.y * 58. - a.x * 5.);
  // Below nothing, there's no point of light in the middle: only the haze round one.
  float bright = vLight.w < 0. ? haze : ((exp(-d * d * 46.) + haze) * (1. - .4 * vLight.w) + rays * vLight.w) * edge;
  colour = vec4(vLight.rgb * bright * shown(.02), 0.);
}`;

/** The tree: one line, from the snow to the star, the way our lamps are printed. */
export const LINE_VERTEX = `${TOP}${CAMERA}
layout(location = 0) in vec2 aCorner;   // side, −1 or 1, and along, 0 or 1
uniform mat4 uView;
uniform vec4 uTree;      // where it stands, and how tall it is
uniform vec4 uTurns;     // radius, turns, how many pieces, how much is drawn
uniform vec4 uPen;       // the screen in pixels, the line's width, and how brightly it's drawn
uniform float uTime;
uniform bool uSoft;
out vec2 vPicture;
flat out float vNearness;
out float vSide;
out vec3 vLight;

const float TAU = 6.2831853;

vec3 tree(float u) {
  float a = u * uTurns.y * TAU, left = 1. - u, tier = fract(u * 4.);
  // Four skirts, each flaring out over the next, and pleated like a lampshade.
  float skirt = mix(.70 + .46 * pow(1. - tier, 1.7), 1.16, smoothstep(.965, 1., tier));
  float fold = 1. + .085 * cos(9. * a + 1.15 * TAU * u) * (.3 + .7 * left);
  float r = uTurns.x * pow(left, .86) * mix(1., skirt, smoothstep(0., .1, left)) * fold + .004 * u;
  return uTree.xyz + vec3(r * cos(a), r * sin(a), u * uTree.w);
}
vec3 inView(vec3 p) { return (uView * vec4(p, 1.)).xyz; }

void main() {
  float u = min((float(gl_InstanceID) + aCorner.y) / uTurns.z, uTurns.w), part = .5 / uTurns.z;
  vec3 here = inView(tree(u));
  vec2 on = seen(here);
  vec2 way = (seen(inView(tree(min(1., u + part)))) - seen(inView(tree(max(0., u - part))))) * uFit.xy * uPen.xy;
  vec2 across = normalize(vec2(-way.y, way.x) + 1e-6);
  float reach = uPen.z * .5 + 1.;
  vSide = aCorner.x * reach;
  vPicture = on + across * vSide * 2. / uPen.xy / uFit.xy;
  vNearness = -1. / here.z;
  gl_Position = onScreen(vPicture);

  // It's dimmer round the back, and already softens where it turns away from us.
  vec3 middle = inView(uTree.xyz + vec3(0., 0., u * uTree.w));
  float facing = dot(normalize(here - middle), -normalize(middle));
  float front = smoothstep(.02, .74, facing);
  float drawn = uTurns.w - u;
  float hot = exp(-max(0., drawn) * uTurns.y * .55) * smoothstep(1.06, 1., uTurns.w);
  float climb = exp(-pow((u - fract(uTime / 7.5) * 1.5) * 13., 2.)) * step(1., uTurns.w);
  vLight = mix(vec3(1., .67, .28), vec3(1., .93, .80), clamp(hot + climb * .6, 0., 1.));
  vLight *= mix(.16, .92, front) + hot * .9 + climb * .3 * front;
  // Where the line turns away at the sides, its glow would show corners.
  if (uSoft) vLight *= smoothstep(.1, .62, abs(facing));
}`;

export const LINE_FRAGMENT = `${TOP}${HIDDEN}
uniform vec4 uPen;
uniform bool uSoft;
in float vSide;
in vec3 vLight;
out vec4 colour;
void main() {
  float d = abs(vSide) / (uPen.z * .5);
  float cover = uSoft ? exp(-d * d * 4.5) : clamp(uPen.z * .5 + .5 - abs(vSide), 0., 1.) * min(1., uPen.z);
  colour = vec4(vLight * cover * uPen.w * shown(.03), 0.);
}`;

/** Snow, falling through the light of whichever lamps are on. */
export const snowVertex = (lamps: number) => `${TOP}${CAMERA}
layout(location = 0) in vec2 aCorner;
uniform float uTime;
uniform float uAspect;
uniform float uLeast;
uniform vec4 uLamp[${lamps}];   // in front of the camera, and how bright right now
out vec2 vAt;
out vec2 vPicture;
flat out float vNearness;
flat out vec4 vLight;
flat out float vSoft;

vec4 chance(uint n) {
  uvec4 v = uvec4(n, n * 747796405u + 1u, n ^ 2654435769u, n * 1664525u + 1013904223u) * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return vec4(v >> 8u) / 16777216.;
}

void main() {
  vec4 r = chance(uint(gl_InstanceID)), q = chance(uint(gl_InstanceID) + 5000u);
  float z = .30 * pow(11., r.z);
  // Falling and drifting at the same pace everywhere, so slower the further off.
  vec2 pace = uLens * uFit.xy / z * .5;
  float sway = sin(uTime * (.35 + .5 * q.x) + 6.283 * q.y) * .010;
  vec2 spot = fract(vec2(
    r.x + (sway - uTime * (.004 + .004 * q.z)) * pace.x,
    r.y - uTime * (.017 + .012 * q.w) * pace.y
  )) * 2.2 - 1.1;
  vec2 picture = (spot - uFit.zw) / uFit.xy;
  vec3 p = vec3((picture + uShift) / uLens * z, -z);
  float n = 1. / z, blur = abs(n - uStep.z) * .0011;
  float real = mix(.00055, .00125, q.x * q.x) * uLens.y * n;
  float size = max(real + blur, uLeast);
  vec3 lit = vec3(.060, .078, .112);
  for (int i = 0; i < ${lamps}; i++) {
    vec3 d = uLamp[i].xyz - p;
    lit += vec3(1., .73, .42) * uLamp[i].w / (dot(d, d) + .012);
  }
  vAt = aCorner;
  vNearness = n;
  vSoft = clamp(real / size, .15, 1.);
  vLight = vec4(1. - exp(-lit * 2.2), min(1., pow(real / size, 1.6) + .04));
  vPicture = picture - uLens * uStep.xy * (n - uStep.z) + aCorner * size * vec2(1. / uAspect, 1.);
  gl_Position = onScreen(vPicture);
}`;

export const SNOW_FRAGMENT = `${TOP}${HIDDEN}
in vec2 vAt;
flat in vec4 vLight;
flat in float vSoft;
out vec4 colour;
void main() {
  float a = smoothstep(1., mix(.72, .15, vSoft), length(vAt)) * vLight.a * shown(.05);
  colour = vec4(vLight.rgb * a, 1.);
}`;
