import { DOLLAR, HALF_X, HALF_Z, HOUR, STRIP, SUN } from "./relief.ts";
import { LABELS } from "./print.ts";

const f = (n: number) => n.toFixed(5);
export const PITCH = STRIP / 20; // from one printed line to the next

const BASE = /* glsl */ `
uniform highp sampler2D uRelief; // sun, slope along x, slope along z, height
uniform sampler2D uFibre;
uniform float uCosts[84];
uniform sampler2D uLogs, uName, uLabels;
uniform float uWrong[56];
uniform vec4 uNameAt;
uniform vec2 uHot;      // the strip that was found, and how red it is
uniform vec2 uHotX;     // where its spike starts and ends
uniform float uNow;     // nothing is printed after this x yet
uniform vec3 uSpans;    // two spans marked along the front edge: from, between, to
uniform float uRows, uAspect, uTime, uSplit, uHaze, uQuiet, uTags;
uniform vec3 uC, uAxis; // the lens: its middle, its axis
uniform float uR, uGrow; // its radius, and how far it has come into view
uniform vec2 uView, uQuietAt;
uniform float uPixel, uCorner;
const vec3 SUN = vec3(${SUN.map(f).join(",")});
const float PI = 3.14159265;
const float HOUR = ${f(HOUR)};
const float DOLLAR = ${f(DOLLAR)};
const float PITCH = ${f(PITCH)};
const float STRIP = ${f(STRIP)};
const float CURVE = 4.2; // radius of each face of the glass, for a lens of radius 1
// Colours are the squares of what is seen, because finish() takes a square root.
const vec3 PAPER = vec3(0.7621, 0.7987, 0.7437);
const vec3 HAZE = vec3(0.8214, 0.8504, 0.8169);
const vec3 INK = vec3(0.0043, 0.0171, 0.0126);
const vec3 RED = vec3(0.6364, 0.0049, 0.0308);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** What an hour costs at any x. The same sum as costAt in relief.ts. */
float costAt(float x, float strip) {
  float h = x / HOUR + 5.5;
  int row = int(strip) * 12;
  float end = clamp(h, 0., 11.);
  float out_ = clamp(1. - abs(h - end) / .95, 0., 1.);
  float i = min(floor(end), 10.), k = end - i;
  float a = uCosts[row + int(i)], b = uCosts[row + int(i) + 1];
  return (a + (b - a) * k * k * (3. - 2. * k)) * out_ * out_ * (3. - 2. * out_);
}
/** 1 where the bill is printed already, 0 where it is not. */
float printedBy(float x) { return smoothstep(uNow + .7, uNow - .7, x); }
/** The height, worked out exactly. */
float rise(vec2 p) {
  float s = p.y / STRIP + 3.5, i = floor(s);
  if (i < 0. || i > 6.) return 0.;
  float a = max(sin(PI * (s - i)), 0.);
  return costAt(p.x, i) * DOLLAR * a * sqrt(a) * printedBy(p.x);
}
const vec2 HALF = vec2(${f(HALF_X)}, ${f(HALF_Z)});
/** Sun, slopes and height, from the texture. The sheet is flat and lit past its edges. */
vec4 field(vec2 p) {
  vec2 q = abs(p);
  if (q.x > HALF.x || q.y > HALF.y) return vec4(1., 0., 0., 0.);
  vec4 m = textureLod(uRelief, p / HALF * .5 + .5, 0.);
  float k = printedBy(p.x);
  return vec4(mix(1., m.x, k), m.yzw * k);
}
/** The room: pale, brighter towards the window that the sun comes through. */
vec3 room(vec3 d) {
  vec3 c = mix(HAZE * .62, HAZE * 1.02, smoothstep(-.35, .25, d.y));
  c = mix(c, vec3(.60, .66, .66), smoothstep(.2, 1., d.y));
  vec3 side = normalize(cross(SUN, vec3(0., 1., 0.)));
  vec3 up = cross(side, SUN);
  vec2 q = vec2(dot(d, side), dot(d, up)) / max(dot(d, SUN), .001);
  float pane = smoothstep(.36, .30, abs(q.x)) * smoothstep(.50, .44, abs(q.y)) * step(0., dot(d, SUN));
  pane *= 1. - .9 * smoothstep(.022, .014, abs(q.x)) - .0 * q.y;
  c += vec3(5.2, 5., 4.6) * pane;
  c += vec3(1.1, 1.15, 1.15) * smoothstep(.93, .97, d.y) ;
  return c;
}`;

/** The sheet of paper and everything printed on it. */
export const SHEET = /* glsl */ `
float quiet = 0.;
/** How much light the lens lets through to a point below it, for red, green and blue. */
vec3 past(vec3 p) {
  float t = dot(uC - p, uAxis) / dot(SUN, uAxis);
  if (t < 0.) return vec3(1.);
  float r = length(p + SUN * t - uC) / uR;
  if (r > 1.5) return vec3(1.);
  float soft = 1. / (.018 + .045 * t / uR);
  float ring = clamp((.0825 - abs(r - 1.0675)) * soft + .5, 0., 1.);
  float inside = clamp((1. - r) * soft + .5, 0., 1.);
  vec3 s = max(abs(1. - t / (uR * CURVE * vec3(1.05, 1., .95))), vec3(.16));
  vec3 spot = clamp((s - r) * soft + .5, 0., 1.) / (s * s);
  vec3 through = .50 + .46 * min(spot, vec3(3.2));
  return mix(vec3(1.), mix(vec3(1.), through, inside) * (1. - .70 * ring), uGrow);
}
/** Share of a window of width w that a run of bars covers. Exact, so it never flickers. */
float bars(float x, float duty, float w) {
  float a = x - w * .5, b = x + w * .5;
  return ((floor(b) - floor(a)) * duty + min(fract(b), duty) - min(fract(a), duty)) / w;
}
float within(vec2 p, vec4 box, float soft) {
  vec2 a = p - box.xy, b = box.xy + box.zw - p;
  vec2 k = smoothstep(0., soft, a) * smoothstep(0., soft, b);
  return k.x * k.y;
}
float stamp(sampler2D map, vec2 p, vec4 box, vec2 dx, vec2 dy) {
  vec2 uv = (p - box.xy) / box.zw;
  if (min(uv.x, uv.y) < 0. || max(uv.x, uv.y) > 1.) return 0.;
  vec2 size = vec2(textureSize(map, 0));
  vec2 gx = dx / box.zw, gy = dy / box.zw;
  float a = textureGrad(map, uv, gx * .7, gy * .7).r;
  // When it is magnified, sharpen the edge that the texture has blurred.
  float texel = max(length(gx * size), length(gy * size));
  float k = clamp(texel, .18, 1.);
  return clamp((a - .5) / k + .5, 0., 1.);
}
vec3 sheet(vec3 p, vec2 dx, vec2 dy) {
  vec4 m = field(p.xz);
  vec3 n = normalize(vec3(-m.y, 1., -m.z));
  float lit = max(dot(n, SUN), 0.) / SUN.y * m.x;

  // How dark the engraver would make this point.
  float printed = within(p.xz, vec4(-13.6, -9.4, 27.2, 18.0), 1.1);
  printed *= printedBy(p.x);
  float shade = 1. - smoothstep(0., 1.02, lit);
  float tone = (.10 + .74 * shade - .05 * smoothstep(1., 1.5, lit)) * printed;
  float word = uNameAt.z > 0. ? stamp(uName, p.xz, uNameAt, dx, dy) : 0.;
  float ruled = max(printed, word);

  float strip = floor(p.z / STRIP + 3.5);
  float k = p.z / PITCH + 4000.;
  float w = clamp(max(abs(dx.y), abs(dy.y)) * 1.1 / PITCH, .004, 60.);
  float row = floor(k), v = fract(k);
  // Swelling lines, and a second set across them where it is darkest.
  // On a steep face the lines would spread, so more are cut between them.
  float steep = abs(m.z);
  float ink = printed > 0. ? bars(k - .5 + tone * .5, tone, w) : 0.;
  if (steep > .7) {
    ink = mix(ink, bars(k * 2. - .5 + tone * .5, tone, w * 2.), smoothstep(.7, 1.5, steep));
    ink = mix(ink, bars(k * 4. - .5 + tone * .5, tone, w * 4.), smoothstep(2.1, 3.4, steep));
  }
  // The name is solid, but for the hair of paper between its lines.
  if (word > 0.) ink = mix(ink, 1. - bars(k + .5, .07, w) * .75, word);
  tone = mix(tone, .955, word);
  float deep = max(tone - .52, 0.) * .75 * (1. - word);
  if (deep > 0.) {
    float wc = clamp((abs(dx.x) + abs(dy.x)) * .8 / PITCH + (abs(dx.y) + abs(dy.y)) * .6 / PITCH, .004, 60.);
    ink = max(ink, bars((p.x * .8 + p.z * .6) / PITCH, deep, wc));
  }

  // Come close enough and each line is a line of log.
  float close = smoothstep(.140, .080, max(w, max(abs(dx.x), abs(dy.x)) * 1.6 / PITCH)) * step(.001, ruled);
  float wrong = 0.;
  if (close > 0.) {
    float s = strip < 0. || strip > 6. ? mod(row, 7.) : strip;
    float line = s * 8. + mod(row, 8.);
    vec2 scale = vec2(1. / (PITCH * uAspect), 1. / uRows);
    vec2 uv = vec2(p.x / (PITCH * uAspect) + hash(vec2(row, 3.)), (line + v) / uRows);
    // Take the slopes before the wrap, so the ends of the rows do not smear.
    float t = textureGrad(uLogs, uv, dx * scale / vec2(1., PITCH), dy * scale / vec2(1., PITCH)).r;
    t = clamp((t - .5) * 1.35 + .5, 0., 1.);
    float band = smoothstep(.0, w + .02, v - .03) * smoothstep(.0, w + .02, .97 - v);
    float dark = smoothstep(.42, .60, tone);
    float text = mix(t * .92 + tone * .30, band * (1. - t * .93), dark);
    ink = mix(ink, text * smoothstep(.0, .06, tone), close);
    wrong = uWrong[int(line)];
  }
  if (uTags > 0. && (abs(p.x) > 12.9 || p.z > 8.05)) ink = max(ink, stamp(uLabels, p.xz, vec4(${LABELS.map(f).join(",")}), dx, dy) * uTags);

  if (uSpans.z > uSpans.x && p.z > 9.1 && p.z < 9.62) {
    // The span before is hatched and the latest one is solid.
    float here = step(uSpans.x + .1, p.x) * step(p.x, uSpans.z - .1);
    float last = step(uSpans.y + .1, p.x), first = step(p.x, uSpans.y - .1);
    float slant = (p.x + p.z) / .30;
    float ws = clamp((abs(dx.x) + abs(dy.x) + abs(dx.y) + abs(dy.y)) / .30, .01, 60.);
    ink = max(ink, here * max(last, first * bars(slant, .42, ws)));
  }

  // Red ink for the function that was found, for as long as its spike lasted.
  float hot = step(abs(strip - uHot.x), .5) * smoothstep(-.7, .7, p.x - uHotX.x) * smoothstep(.7, -.7, p.x - uHotX.y);
  hot *= uHot.y * smoothstep(.02, .30, m.w);
  hot *= mix(1., mix(.0, 1., wrong), close);
  vec3 pen = mix(INK, RED, hot);

  float fibre = texture2D(uFibre, p.xz * vec2(2.7, .75)).r;
  vec3 paper = PAPER * (.975 + .05 * fibre);
  paper *= mix(.70 + .22 * quiet, 1., smoothstep(0., .95, lit)) * (1. + .05 * smoothstep(1., 1.6, lit));
  paper *= past(p);
  return mix(paper, pen, clamp(ink, 0., 1.) * .99 * (1. - .97 * quiet));
}
vec3 hazed(vec3 c, vec3 p) {
  float far = length(p - cameraPosition);
  return mix(c, HAZE, 1. - exp(-pow(far * uHaze, 4.)));
}
/** Hold back the brightest light, darken the corners, add grain, and encode for the screen. */
vec4 finish(vec3 c, float a) {
  vec2 q = gl_FragCoord.xy / uView - .5;
  c *= 1. - .11 * smoothstep(.16, .78, dot(q, q) * 1.6);
  vec3 over = max(c - .78, 0.);
  c = sqrt(min(c, .78) + over / (1. + over / .22));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .016;
  return vec4(c, a);
}`;

export const PAPER_VERTEX = /* glsl */ `
${BASE}
varying vec3 vP;
void main() {
  vP = position;
  vP.y = rise(position.xz);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
export const PAPER_FRAGMENT = /* glsl */ `
${BASE}${SHEET}
varying vec3 vP;
void main() {
  // Where the words stand, the print steps back.
  vec2 q = gl_FragCoord.xy / uView;
  quiet = uQuiet * (uView.x > uView.y * .9 ? smoothstep(uQuietAt.x, uQuietAt.y, q.x) : smoothstep(.40, .56, q.y));
  // And under a reading in the lower left corner.
  vec2 corner = smoothstep(vec2(90.), vec2(0.), gl_FragCoord.xy / uPixel - vec2(265., 70.));
  quiet = max(quiet, corner.x * corner.y * uCorner);
  gl_FragColor = finish(hazed(sheet(vP, dFdx(vP.xz), dFdy(vP.xz)), vP), 1.);
}`;

/** The air behind everything: the colour that the far end of the sheet fades into. */
export const AIR_VERTEX = "void main() { gl_Position = vec4(position.xy, 1., 1.); }";
export const AIR_FRAGMENT = /* glsl */ `
${BASE}${SHEET}
void main() { gl_FragColor = finish(HAZE, 1.); }`;

const PLACE = /* glsl */ `
varying vec3 vP; varying vec3 vL; varying vec3 vN;
void main() {
  vL = position; vN = normal;
  vP = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
export const GLASS_VERTEX = PLACE;
export const RING_VERTEX = PLACE;

/** The lens. Each ray is bent at both faces and then followed to the paper. */
export const GLASS_FRAGMENT = /* glsl */ `
${BASE}${SHEET}
uniform mat3 uTurn; // from the lens to the world
varying vec3 vP; varying vec3 vL; varying vec3 vN;
const float RIM = .05;
/** Leaves the glass through its lower face. xyz is the new direction. */
vec3 leave(vec3 o, vec3 d, float n, out vec3 at) {
  float mid = sqrt(CURVE * CURVE - 1.) - RIM;
  vec3 c = vec3(0., mid, 0.); // the lower face curves around a point above
  vec3 q = o - c;
  float b = dot(q, d), e = dot(q, q) - CURVE * CURVE;
  at = o + d * (-b + sqrt(max(b * b - e, 0.)));
  vec3 out_ = refract(d, -normalize(at - c), n);
  return dot(out_, out_) < .5 ? d : out_;
}
vec3 land(vec3 o, vec3 d) {
  // Follow the ray down through the relief.
  if (d.y > -.04) return o + d * 60.;
  float a = max((o.y - 3.7) / -d.y, 0.), b = o.y / -d.y;
  // In front of the relief the sheet is flat, so there is nothing to look for.
  if (min(o.z + d.z * a, o.z + d.z * b) > STRIP * 3.5) return o + d * b;
  float stepped = (b - a) / 12., t = a, last = a;
  for (int i = 0; i < 12; i++) {
    t += stepped;
    vec3 p = o + d * t;
    if (p.y < field(p.xz).w) break;
    last = t;
  }
  for (int i = 0; i < 5; i++) {
    float mid = (t + last) * .5;
    vec3 p = o + d * mid;
    if (p.y < rise(p.xz)) t = mid; else last = mid;
  }
  return o + d * t;
}
void main() {
  vec3 view = normalize(vP - cameraPosition);
  vec3 n = normalize(vL + vec3(0., sqrt(CURVE * CURVE - 1.) - RIM, 0.));
  vec3 normal = uTurn * n;
  vec3 d = refract(view * uTurn, n, 1. / 1.5);
  vec3 at, r, atR, atB;
  r = leave(vL, d, 1.5, at);
  float edge = length(at.xz);
  vec3 o = uC + uTurn * (at * uR), dir = uTurn * r;
  vec3 hit = land(o, dir);
  vec2 dx = dFdx(hit.xz), dy = dFdy(hit.xz);
  // Where two neighbours land on different slopes their gap says nothing about detail.
  float wide = length(cameraPosition - hit) * .012;
  dx = clamp(dx, -wide, wide); dy = clamp(dy, -wide, wide);
  vec3 c = sheet(hit, dx, dy);
  if (uSplit > 0.) {
    // Blue bends more than red, so colours part towards the rim.
    vec3 red = uTurn * leave(vL, refract(view * uTurn, n, 1. / 1.495), 1.495, atR);
    vec3 blue = uTurn * leave(vL, refract(view * uTurn, n, 1. / 1.506), 1.506, atB);
    vec3 a = uC + uTurn * (atR * uR), b = uC + uTurn * (atB * uR);
    // Both land on the slope that the green ray found.
    vec4 m = field(hit.xz);
    vec3 up = normalize(vec3(-m.y, 1., -m.z));
    vec3 pr = a + red * dot(hit - a, up) / min(dot(red, up), -.12);
    vec3 pb = b + blue * dot(hit - b, up) / min(dot(blue, up), -.12);
    vec2 most = vec2(PITCH * .5);
    pr.xz = hit.xz + clamp(pr.xz - hit.xz, -most, most);
    pb.xz = hit.xz + clamp(pb.xz - hit.xz, -most, most);
    c.r = sheet(pr, dx, dy).r;
    c.b = sheet(pb, dx, dy).b;
  }
  c = hazed(c, hit);
  // Thick glass is faintly green, and its edge gathers the dark of the ring.
  c *= exp(-distance(vL, at) * vec3(.115, .020, .055));
  c *= mix(1., .30, smoothstep(.90, 1.02, edge));
  float f = .04 + .96 * pow(1. - max(dot(-view, normal), 0.), 5.);
  c = mix(c, room(reflect(view, normal)), f);
  // The lower face throws the window back too.
  vec3 back = refract(reflect(d, -normalize(at - vec3(0., sqrt(CURVE * CURVE - 1.) - RIM, 0.))), -n, 1.5);
  if (dot(back, back) > .5) c += room(uTurn * back) * .022;
  gl_FragColor = finish(c, 1.);
}`;

/** The ring: blackened steel, knurled on the outside, worn bright on its edges. */
export const RING_FRAGMENT = /* glsl */ `
${BASE}${SHEET}
uniform mat3 uTurn;
varying vec3 vP; varying vec3 vL; varying vec3 vN;
void main() {
  vec3 view = normalize(vP - cameraPosition);
  vec3 n = normalize(vN);
  float r = length(vL.xz), turn = atan(vL.z, vL.x);
  float side = smoothstep(.80, .97, abs(dot(n, normalize(vec3(vL.x, 0., vL.z))))) * step(1.05, r);
  vec3 along = vec3(-vL.z, 0., vL.x) / r;
  float a = turn * 150. / 6.28318, b = vL.y * 26.;
  vec2 diamond = vec2(abs(fract(a + b) - .5), abs(fract(a - b) - .5)) * 2.;
  float far = fwidth(a) + fwidth(b);
  float fine = smoothstep(1.1, .35, far) * side;
  vec2 slope = vec2(sign(fract(a + b) - .5), sign(fract(a - b) - .5));
  n = normalize(n + fine * .42 * (along * (slope.x + slope.y) + vec3(0., 1., 0.) * (slope.x - slope.y)));
  vec3 normal = uTurn * n;
  float groove = mix(1., .45 + .75 * smoothstep(.0, .55, min(diamond.x, diamond.y)), fine);
  vec3 seen = reflect(view, normal);
  // The top is brushed around, so its shine is spread along the ring.
  float top = smoothstep(.6, .95, abs(n.y));
  vec3 round_ = uTurn * along;
  vec3 light = room(seen);
  light = mix(light, (room(normalize(seen + round_ * .16)) + room(normalize(seen - round_ * .16)) + room(normalize(seen + round_ * .34)) + room(normalize(seen - round_ * .34))) * .25, top);
  if (seen.y < 0.) light = mix(light, PAPER * .75, smoothstep(0., -.3, seen.y));
  float f = pow(1. - max(dot(-view, normal), 0.), 5.);
  vec3 steel = mix(vec3(.040, .046, .048), vec3(.8), f);
  float worn = smoothstep(.55, .72, abs(n.y)) * (1. - smoothstep(.80, .95, abs(n.y)));
  steel = mix(steel, vec3(.40, .41, .40), worn * .8);
  // Light on a brushed ring gathers in rays across it.
  vec3 half_ = normalize(SUN - view);
  float across = dot(round_, half_);
  float rays = pow(max(1. - across * across, 0.), 90.) * smoothstep(-.1, .5, dot(normal, half_));
  vec3 c = light * steel * groove + vec3(1., .98, .93) * rays * .55 * top;
  gl_FragColor = finish(hazed(c, vP), 1.);
}`;
