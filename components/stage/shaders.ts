import { FOLD, SAMPLES } from "../../lib/form/form.ts";
import { LIFT, SOURCES, WARM } from "../../lib/form/scene.ts";

/**
 * All light in the scene is worked out analytically from the lamp's own
 * geometry: no light maps, no post-processing, no render targets. That keeps
 * it small, sharp at any size, and identical on every device that has WebGL2.
 *
 * Units: 1 = 100 mm. Colours are linear until `present()`.
 */
const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
#define TAU 6.283185307
#define MM 0.01
`;

const COLOUR = /* glsl */ `
uniform float uExposure;

float grain(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

// AgX: the same film response the still renders use, so a lamp in real time
// and a lamp in a photograph sit side by side without looking different.
vec3 present(vec3 c) {
  const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                          0.0784335999999992, 0.878468636469772, 0.0784336,
                          0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                          -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                          -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  c = inset * max(c * uExposure, vec3(0.0));
  c = clamp((log2(max(c, vec3(1e-10))) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 c2 = c * c, c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = pow(max(c, vec3(0.0)), vec3(1.28));
  c = luma * 0.0 + mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.16);
  c = outset * c;
  // Dither: eight-bit night gradients band without it.
  float n = grain(gl_FragCoord.xy) + grain(gl_FragCoord.yx + 71.7) - 1.0;
  return clamp(c, 0.0, 1.0) + n / 255.0;
}
`;

const FORM = /* glsl */ `
uniform highp sampler2D uForms;

float knot(int i, int row) {
  return texelFetch(uForms, ivec2(clamp(i, 0, ${SAMPLES - 1}), row), 0).r;
}

// Radius (mm) and its slope at height h, from the profile table.
vec2 profileAt(float h, int row) {
  float x = clamp(h, 0.0, 1.0) * ${(SAMPLES - 1).toFixed(1)};
  float k = min(floor(x), ${(SAMPLES - 2).toFixed(1)});
  float f = x - k, g = 1.0 - f;
  int i = int(k);
  float a = knot(i - 1, row), b = knot(i, row), c = knot(i + 1, row), d = knot(i + 2, row);
  return vec2(
    (a * g * g * g + b * (3.0 * f * f * f - 6.0 * f * f + 4.0) + c * (-3.0 * f * f * f + 3.0 * f * f + 3.0 * f + 1.0) + d * f * f * f) / 6.0,
    ((-a * g * g + b * (3.0 * f * f - 4.0 * f) + c * (-3.0 * f * f + 2.0 * f + 1.0) + d * f * f) * 0.5) * ${(SAMPLES - 1).toFixed(1)}
  );
}
`;

/** Light leaving the wall at height h when the lamp inside is on. */
const GLOW = /* glsl */ `
const vec3 WARM = vec3(${WARM.map((c) => c.toFixed(3)).join(", ")});

// Three points up the axis stand in for the diffused LED in the base.
float sourceAt(int k) { return k == 0 ? ${SOURCES[0][0]} : k == 1 ? ${SOURCES[1][0]} : ${SOURCES[2][0]}; }
float sourceWeight(int k) { return k == 0 ? ${SOURCES[0][1]} : k == 1 ? ${SOURCES[1][1]} : ${SOURCES[2][1]}; }

// Smooth version, for reflections and spill: ignores the pleats.
float glowAt(float h, float radius, float height) {
  float e = 0.0;
  for (int k = 0; k < 3; k++) {
    float dy = (sourceAt(k) - h) * height;
    float d2 = radius * radius + dy * dy;
    e += sourceWeight(k) * radius / (d2 * sqrt(d2));
  }
  return e * 0.30 + 0.16;
}
`;

// ------------------------------------------------------------- the lamps

export const LAMP_VERTEX = `${HEAD}${FORM}
layout(location = 0) in vec2 aGrid;
layout(location = 1) in vec4 iPlace; // x, z, spin, light
layout(location = 2) in vec4 iShape; // height mm, pleats, twist, row
layout(location = 3) in vec4 iFold;  // A, B, warmth, seed
uniform mat4 uViewProj;
out vec3 vPos;
out vec2 vAt;
flat out vec4 vPlace;
flat out vec4 vShape;
flat out vec4 vFold;

void main() {
  float theta = aGrid.x * TAU, h = aGrid.y;
  float r = profileAt(h, int(iShape.w)).x;
  float fold = max(0.0, iFold.x * r - iFold.y * r * r);
  float phase = iShape.y * (theta + iShape.z * h);
  r += fold * (cos(phase) + ${FOLD.toFixed(3)} * cos(2.0 * phase));
  float a = theta + iPlace.z;
  vPos = vec3(iPlace.x + cos(a) * r * MM, ${LIFT.toFixed(3)} + h * iShape.x * MM, iPlace.y + sin(a) * r * MM);
  vAt = vec2(theta, h);
  vPlace = iPlace; vShape = iShape; vFold = iFold;
  gl_Position = uViewProj * vec4(vPos, 1.0);
}
`;

export const lampFragment = (field: boolean) => `${HEAD}${field ? "#define FIELD\n" : ""}${COLOUR}${FORM}${GLOW}
in vec3 vPos;
in vec2 vAt;
flat in vec4 vPlace;
flat in vec4 vShape;
flat in vec4 vFold;
uniform vec3 uEye;
uniform vec3 uNight;       // ambient sky colour
uniform float uWork;       // soft studio light while printing
uniform vec4 uPrint;       // printed height mm, step mm, nozzle angle, heat
uniform vec4 uTip;         // nozzle tip position, brightness
uniform vec2 uCool;        // heat trail length along the line mm, down the wall mm
uniform float uFog;
out vec4 outColour;

void main() {
  float theta = vAt.x, h = vAt.y, height = vShape.x, z = h * height;
  float light = vPlace.w;

#ifndef FIELD
  // The top of an unfinished print is one step lower just ahead of the nozzle.
  float behind = fract((uPrint.z - theta) / TAU);
  float edge = uPrint.x - uPrint.y * behind;
  float cover = clamp((edge - z) / max(fwidth(z), 1e-5) + 0.5, 0.0, 1.0);
  if (cover <= 0.0) discard;
#endif

  vec2 p = profileAt(h, int(vShape.w));
  float fold = max(0.0, vFold.x * p.x - vFold.y * p.x * p.x);
  float dFold = vFold.x - 2.0 * vFold.y * p.x;
  float phase = vShape.y * (theta + vShape.z * h);
  float wave = cos(phase) + ${FOLD.toFixed(3)} * cos(2.0 * phase);
  float dWave = -sin(phase) - ${(2 * FOLD).toFixed(3)} * sin(2.0 * phase);
  float r = p.x + fold * wave;
  float rTheta = fold * vShape.y * dWave;
  float rZ = (p.y * (1.0 + dFold * wave) + fold * vShape.y * vShape.z * dWave) / height;

  float a = theta + vPlace.z;
  vec3 out3 = vec3(cos(a), 0.0, sin(a)), along = vec3(-sin(a), 0.0, cos(a)), up = vec3(0.0, 1.0, 0.0);
  vec3 n = normalize(out3 * r - along * rTheta - up * r * rZ);
  vec3 toEye = uEye - vPos;
  float eyeDist = length(toEye);
  toEye /= eyeDist;
  // The wound direction of the wall, not its shading normal: on the very
  // crest of a fold the two can disagree for a pixel.
  bool inside = !gl_FrontFacing;

  // Layer lines: every 0.2 mm the wall is a rounded bead. Real beads when the
  // camera is close; as they shrink below a pixel they become faint grain.
  float line = z * 5.0 + theta / TAU;
  float px = max(length(vec2(dFdx(z), dFdy(z))) * 5.0, 1e-4);
  float near = 1.0 - smoothstep(0.34, 0.95, px);
  // The bead is averaged over the exact area a pixel covers, so the lines
  // fade as they get finer instead of shimmering.
  float w = px * 1.35, fa = fract(line - 0.5 * w), fb = fract(line + 0.5 * w);
  float bead = ((fb * fb - fb) - (fa * fa - fa)) / w;
  float ga = 2.0 * fa - 1.0, gb = 2.0 * fb - 1.0;
  float bead2 = ((floor(line + 0.5 * w) - floor(line - 0.5 * w)) / 3.0 + (gb * gb * gb - ga * ga * ga) / 6.0) / w;
  float id = floor(line);
  float g1 = grain(vec2(id, 3.7)) - 0.5;
  float g2 = grain(vec2(floor(id / 5.0), 9.1)) - 0.5;
  float g3 = grain(vec2(floor(id / 14.0), 21.4)) - 0.5;
  float striae = g1 * (1.0 - smoothstep(0.5, 1.6, px)) + g2 * (1.0 - smoothstep(2.5, 7.0, px)) + g3 * (1.0 - smoothstep(7.0, 20.0, px));
  vec3 nb = normalize(n + up * bead * 0.85 * near);

  // Pleats shade themselves: valleys see less of the room.
  float open = mix(1.0, 0.5 + 0.5 * clamp(wave, -1.0, 1.0), clamp(fold / 5.0, 0.0, 0.85));

  // ---- light through the wall
  float direct = 0.0, slant = 0.0;
  vec3 wall = out3 * r * MM;
  for (int k = 0; k < 3; k++) {
    vec3 l = vec3(0.0, (sourceAt(k) - h) * height * MM, 0.0) - wall;
    float d2 = dot(l, l), c = max(dot(-n, l) * inversesqrt(d2), 0.0);
    direct += sourceWeight(k) * c / d2;
    slant += sourceWeight(k) * (1.0 / max(c, 0.24) - 1.0);
  }
  direct *= 0.30;
  // The longer the path through the plastic, the deeper and warmer the light.
  vec3 through = exp(-vec3(0.40, 0.78, 1.45) * slant);
  float bounce = 0.125 * mix(1.0, 0.58, smoothstep(0.30, 1.0, h));
  float layerGlow = 1.0 + striae * 0.085 - near * 0.40 * (bead2 - 0.333);
  float facing = 0.72 + 0.28 * abs(dot(n, toEye));
  vec3 warm = mix(WARM, vec3(1.0, 0.50, 0.17), vFold.z);
  vec3 glow = warm * (direct * through + bounce * mix(0.72, 1.12, open) * exp(-vec3(0.04, 0.24, 0.62))) * layerGlow * facing;
  glow *= mix(1.75, 0.80, smoothstep(0.0, 0.92, h)) * (1.0 + 0.6 * smoothstep(0.985, 1.0, h));
  vec3 colour = glow * light * 6.2;

  // ---- light on the wall
  vec3 plastic = vec3(0.80, 0.775, 0.725);
#ifndef FIELD
  vec3 key = normalize(vec3(-0.55, 0.62, 0.56));
  float lit = max(dot(nb, key), 0.0);
  float rim = pow(1.0 - clamp(dot(n, toEye), 0.0, 1.0), 3.0);
  vec3 halfway = normalize(key + toEye);
  float sheen = pow(max(dot(nb, halfway), 0.0), 26.0);
  vec3 studio = vec3(0.60, 0.72, 1.0);
  vec3 room = uNight * (0.55 + 0.45 * nb.y) * open * mix(5.5, 0.8, light);
  colour += plastic * (room + studio * uWork * (lit * open * 0.55 + 0.05)) + studio * uWork * sheen * 0.06;
  colour += studio * rim * (0.010 * (1.0 - light) + 0.05 * uWork) * open;

  // ---- the nozzle's own light, sweeping round as it draws
  vec3 toTip = uTip.xyz - vPos;
  float tip2 = dot(toTip, toTip) + 0.0009;
  float wrap = 0.55 + 0.45 * dot(nb, toTip * inversesqrt(tip2));
  colour += plastic * WARM * uTip.w * wrap * 0.0046 / tip2;

  // ---- fresh line: hot where it was just laid, cooling behind the nozzle
  float trail = behind * TAU * r;
  float hot = uPrint.w * exp(-trail / uCool.x) * exp(-max(edge - z, 0.0) / uCool.y);
  colour += (vec3(1.0, 0.42, 0.10) * hot + vec3(1.0, 0.72, 0.40) * hot * hot * hot) * 3.4;
#else
  colour += plastic * uNight * mix(2.2, 0.6, min(light, 1.0)) * open;
#endif

  if (inside) {
    // Looking in over the rim: the wall is lit directly.
    float deep = mix(2.6, 0.62, smoothstep(0.62, 1.0, h)) * (0.82 + 0.30 * wave * clamp(fold / 4.0, 0.0, 1.0));
    vec3 inner = warm * (direct * 1.3 + bounce * 1.25) * deep * light * 6.4;
    colour = inner + plastic * uNight * 1.4 * h;
#ifndef FIELD
    colour += plastic * WARM * uTip.w * 0.0052 / tip2;
    colour += (vec3(1.0, 0.42, 0.10) * hot) * 2.2;
#endif
  }

  colour = mix(uNight * 0.9, colour, exp(-eyeDist * uFog));
#ifdef FIELD
  outColour = vec4(present(colour), 1.0);
#else
  outColour = vec4(present(colour), cover);
#endif
}
`;

// ---------------------------------------------------- the room and the table

export const ROOM_VERTEX = `${HEAD}
out vec2 vNdc;
void main() {
  vNdc = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(vNdc, 0.9999, 1.0);
}
`;

export const ROOM_FRAGMENT = `${HEAD}${COLOUR}${FORM}${GLOW}
in vec2 vNdc;
uniform mat4 uUnproject;
uniform vec3 uEye;
uniform vec3 uNight;
uniform float uWork;
uniform vec4 uMain;      // height mm, light, printed fraction, spin
uniform vec4 uMainFold;  // pleats, twist, foot radius, bloom
uniform vec4 uTip;
out vec4 outColour;

void main() {
  vec4 far = uUnproject * vec4(vNdc, 1.0, 1.0);
  vec3 rd = normalize(far.xyz / far.w - uEye);
  float height = uMain.x * MM, light = uMain.y, printed = uMain.z;

  vec3 horizon = uNight * 1.25, zenith = uNight * 0.42;
  vec3 colour = mix(horizon, zenith, smoothstep(-0.02, 0.42, rd.y));

  if (rd.y < -0.0005) {
    float t = -uEye.y / rd.y;
    vec3 p = uEye + rd * t;
    float d = length(p.xz);
    float foot = uMainFold.z * MM;

    vec3 stone = vec3(0.060, 0.061, 0.066);
    vec3 ground = stone * (uNight * 9.0 + vec3(0.60, 0.72, 1.0) * uWork * 0.16);

    // Contact shadow while the lamp is off; the lamp erases it by being on.
    float contact = exp(-max(d - foot, 0.0) * 5.5) * smoothstep(0.0, 0.12, printed + 0.02);
    ground *= 1.0 - 0.72 * contact * (1.0 - light * 0.8);

    // Light falling from the whole glowing wall onto the table.
    float pool = 0.0;
    for (int k = 0; k < 4; k++) {
      float h = (float(k) + 0.5) / 4.0;
      float y = ${LIFT.toFixed(3)} + h * height;
      float rk = profileAt(h, 0).x * MM;
      float side = max(d - rk * 0.55, 0.05);
      float q2 = side * side + y * y;
      pool += glowAt(h, rk, height) * rk * y / (q2 * sqrt(q2)) * step(h, printed + 0.02);
    }
    // The pleats throw faint rays, the way a fluted shade does.
    float angle = atan(p.z, p.x) - uMain.w;
    float rays = 1.0 + 0.09 * cos(uMainFold.x * (angle + uMainFold.y * 0.25)) * smoothstep(foot * 0.9, foot * 1.7, d) * exp(-d * 0.55);
    float spill = exp(-abs(d - foot * 1.02) * 15.0) * 0.85;
    ground += stone * WARM * light * (pool * rays * 5.2 + spill * 5.0);

    // Soft reflection: where the mirrored view ray passes closest to the lamp.
    vec3 rr = vec3(rd.x, -rd.y, rd.z);
    float tc = -dot(p.xz, rr.xz) / max(dot(rr.xz, rr.xz), 1e-5);
    if (tc > 0.0) {
      vec3 q = p + rr * tc;
      float h = (q.y - ${LIFT.toFixed(3)}) / max(height, 0.001);
      float blur = 0.03 + 0.20 * tc;
      float rq = profileAt(clamp(h, 0.0, 1.0), 0).x * MM;
      float cover = 1.0 - smoothstep(rq - blur, rq + blur, length(q.xz));
      float vb = blur / max(height, 0.2);
      cover *= smoothstep(-vb, vb, h) * (1.0 - smoothstep(printed - vb, printed + vb, h));
      float fresnel = (0.030 + 0.60 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 6.0)) * exp(-1.15 * q.y);
      ground += WARM * vec3(1.0, 0.94, 0.80) * glowAt(clamp(h, 0.0, 1.0), rq, height) * light * cover * fresnel * 3.0;
      ground += vec3(0.60, 0.72, 1.0) * (uWork * 0.045 + 0.0035) * cover * fresnel * (1.0 - light);
    }

    // The nozzle's pool while it's working.
    vec2 tp = p.xz - uTip.xz;
    float tq = dot(tp, tp) + uTip.y * uTip.y + 0.002;
    ground += stone * WARM * uTip.w * 0.020 * uTip.y / (tq * sqrt(tq) + 0.004);

    colour = mix(colour, ground, exp(-t * 0.055) * smoothstep(0.0005, 0.03, -rd.y));
  }

  // Glow in the air around the lamp.
  float air = 0.0;
  for (int k = 0; k < 4; k++) {
    float h = (float(k) + 0.5) / 4.0;
    vec3 c = vec3(0.0, ${LIFT.toFixed(3)} + h * height, 0.0) - uEye;
    float q2 = dot(c, c) - pow(max(dot(c, rd), 0.0), 2.0);
    air += 0.25 * (0.020 / (q2 + 0.34) + 0.010 / (q2 + 2.6)) * step(h, printed + 0.02);
  }
  colour += WARM * vec3(1.0, 0.86, 0.72) * air * light * uMainFold.w;

  outColour = vec4(present(colour), 1.0);
}
`;

// ---------------------------------------------------------- base and nozzle

export const SOLID_VERTEX = `${HEAD}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 iAt;     // x, z
layout(location = 3) in vec2 iSize;   // radius scale, light
uniform mat4 uViewProj;
uniform vec3 uOffset;
uniform float uScaleRadius;           // 1: use instance radius, 0: keep size
out vec3 vPos; out vec3 vNormal; out float vLight;
void main() {
  vec3 p = aPos;
  p.xz *= mix(1.0, iSize.x, uScaleRadius);
  vPos = p + uOffset + vec3(iAt.x, 0.0, iAt.y);
  vNormal = aNormal; vLight = iSize.y;
  gl_Position = uViewProj * vec4(vPos, 1.0);
}
`;

export const SOLID_FRAGMENT = `${HEAD}${COLOUR}
in vec3 vPos; in vec3 vNormal; in float vLight;
uniform vec3 uEye;
uniform vec3 uNight;
uniform vec3 uTint;
uniform float uMetal;
uniform float uWork;
uniform vec4 uTip;
uniform float uFog;
uniform float uReach; // how far up the nozzle its own light reaches
uniform vec2 uCeiling; // where it has to be gone, and how much room it has to fade in: pixels
out vec4 outColour;
void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vPos);
  vec3 rv = reflect(-v, n);
  vec3 key = normalize(vec3(-0.55, 0.62, 0.56));
  vec3 cool = vec3(0.60, 0.72, 1.0), warm = vec3(1.0, 0.565, 0.235);
  vec3 toTip = uTip.xyz - vPos;
  float d2 = dot(toTip, toTip) + 0.0006;
  // Metal mirrors a simple room: a tall soft window on the left, a slim one
  // on the right, dark between, and the hot line glowing from below.
  vec2 round = normalize(rv.xz + vec2(1e-5));
  float left = smoothstep(0.80, 0.97, dot(round, normalize(vec2(-0.86, 0.50))));
  float slim = smoothstep(0.975, 0.995, dot(round, normalize(vec2(0.93, 0.36))));
  float tall = 0.35 + 0.65 * smoothstep(-0.7, 0.5, rv.y);
  vec3 metal = uTint * (uNight * 5.0 + cool * (uWork * 1.35 + 0.05) * (left * tall + slim * 0.55 + 0.035));
  float below = smoothstep(0.15, -0.95, rv.y) + 0.10;
  metal += uTint * warm * uTip.w * 0.00125 / d2 * below;
  vec3 matte = uTint * (uNight * 6.0 * (0.6 + 0.4 * n.y) + cool * uWork * max(dot(n, key), 0.0) * 0.55);
  matte += uTint * warm * uTip.w * 0.0030 / d2 * max(dot(n, toTip * inversesqrt(d2)), 0.0);
  vec3 colour = mix(matte, metal, uMetal);
  colour += uTint * warm * vLight * (0.5 + 0.5 * n.y) * 0.9 * (1.0 - uMetal);
  // The tube above the nozzle is lost in the dark of the room.
  float shown = mix(1.0, exp(-max(vPos.y - uTip.y - 0.060, 0.0) / uReach), uMetal);
  colour = mix(uNight * 0.9, colour, exp(-length(uEye - vPos) * uFog) * shown);
  float clear = smoothstep(0.0, uCeiling.y, uCeiling.x - gl_FragCoord.y);
  outColour = vec4(present(colour), mix(1.0, min(1.0, shown * 6.0) * clear, uMetal));
}
`;

// ------------------------------------------------ light sprites (additive)

export const SPRITE_VERTEX = `${HEAD}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iAt;    // centre, size
layout(location = 2) in vec4 iTint;  // colour
uniform mat4 uViewProj;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uFlat;                 // 1: lies on the table, 0: faces the camera
uniform vec3 uEye;
uniform float uFog;
out vec2 vCorner; out vec3 vTint; flat out float vSeed;
void main() {
  vSeed = float(gl_InstanceID) * 17.31;
  vec3 side = mix(uRight, vec3(1.0, 0.0, 0.0), uFlat), top = mix(uUp, vec3(0.0, 0.0, 1.0), uFlat);
  vec3 p = iAt.xyz + (side * aCorner.x + top * aCorner.y) * iAt.w;
  vCorner = aCorner;
  vTint = iTint.rgb * iTint.a * exp(-length(uEye - iAt.xyz) * uFog);
  gl_Position = uViewProj * vec4(p, 1.0);
}
`;

export const SPRITE_FRAGMENT = `${HEAD}
in vec2 vCorner; in vec3 vTint; flat in float vSeed;
uniform float uSharp;
out vec4 outColour;
float grain(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
void main() {
  float d2 = dot(vCorner, vCorner);
  if (d2 > 1.0) discard;
  float soft = 1.0 - d2;
  float a = soft * soft / (1.0 + d2 * uSharp);
  vec3 c = vTint * a;
  outColour = vec4(max(c + (grain(gl_FragCoord.xy + vSeed) - 0.5) * 0.7 / 255.0 * smoothstep(0.0, 0.01, a), vec3(0.0)), 0.0);
}
`;
