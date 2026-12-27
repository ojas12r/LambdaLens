/**
 * The page is one sheet of paper: a sample AWS bill, printed as an engraving, with a lens over it.
 * Scrolling sets the time and the time sets everything else, so scrolling back shows the same picture.
 * Only the lens's slight drift and its lean towards the pointer run on their own.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  type IUniform,
} from "three";
import type { Bill } from "@/lib/landing/bill";
import { AIR_FRAGMENT, AIR_VERTEX, GLASS_FRAGMENT, GLASS_VERTEX, PAPER_FRAGMENT, PAPER_VERTEX, RING_FRAGMENT, RING_VERTEX } from "./glsl.ts";
import { asideAt, eyeAt, farAt, lensAt, lookAt, redAt } from "./path.ts";
import { labels, logs, name, NAME } from "./print.ts";
import { HALF_X, HALF_Z, heightAt, hourX, HOUR, relief, STRIP } from "./relief.ts";
import { clamp, step } from "./timeline.ts";

export type Report = { time: number; strip: number; hour: number };
export type Options = {
  canvas: HTMLCanvasElement;
  bill: Bill;
  onFrame: (r: Report) => void;
  onLoad?: (part: number) => void;
};

/** What to give up, step by step, when frames take too long. */
const LEVELS = [
  { ratio: 2, split: 1 },
  { ratio: 1.5, split: 1 },
  { ratio: 1.25, split: 0 },
  { ratio: 1, split: 0 },
  { ratio: 0.8, split: 0 },
];
/** Graphics built into a processor start a step down, so they never begin with a stutter. */
const SMALL = /intel|iris|uhd|radeon(\(tm\))? graphics|vega \d|mali|adreno|powervr|swiftshader|llvmpipe/i;
const UP = new Vector3(0, 1, 0);

/**
 * A flat grid that reaches past the haze. It only has to carry the outline of the hills, since every
 * pixel works out its own slope. Triangles smaller than a few pixels would cost far more than they show.
 */
function ground() {
  const spread = (half: number, n: number) => {
    const at = Array.from({ length: n + 1 }, (_, i) => -half + (2 * half * i) / n);
    return [-420, -160, -70, -36, -22, ...at, 22, 36, 70, 160, 420];
  };
  const xs = spread(HALF_X, 112);
  const zs = spread(HALF_Z, 99);
  const points = new Float32Array(xs.length * zs.length * 3);
  zs.forEach((z, j) => xs.forEach((x, i) => points.set([x, 0, z], (j * xs.length + i) * 3)));
  const faces: number[] = [];
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < xs.length - 1; i++) {
      const a = j * xs.length + i;
      const b = a + xs.length;
      faces.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(points, 3));
  g.setIndex(faces);
  return g;
}

/** The grain of the paper: soft noise that meets itself at the edges. */
function fibre() {
  const n = 256;
  const cells = 16;
  const at = (i: number, j: number) => Math.abs(Math.sin((i % cells) * 127.1 + (j % cells) * 311.7) * 43758.5453) % 1;
  const ease = (k: number) => k * k * (3 - 2 * k);
  const out = new Uint8Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [u, v] = [(x / n) * cells, (y / n) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [ease(u - i), ease(v - j)];
      const top = at(i, j) * (1 - a) + at(i + 1, j) * a;
      const low = at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a;
      out[y * n + x] = 255 * (top * (1 - b) + low * b);
    }
  const t = new DataTexture(out, n, n, RedFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** The glass: two shallow caps and a thin rim, with a radius of 1. */
function lens() {
  const [curve, rim, n] = [4.2, 0.05, 40];
  const cap = (r: number) => Math.sqrt(curve * curve - r * r) - Math.sqrt(curve * curve - 1) + rim;
  const points: Vector2[] = [];
  for (let i = 0; i <= n; i++) points.push(new Vector2(1 - i / n, cap(1 - i / n)));
  return new LatheGeometry(points, 128);
}

function ring() {
  // A cross-section with small slanted corners, each side with its own points so edges stay crisp.
  const [a, b, h, c] = [0.985, 1.15, 0.12, 0.022];
  const corners: [number, number][] = [
    [a, h - c], [a + c, h], [b - c, h], [b, h - c], [b, -h + c], [b - c, -h], [a + c, -h], [a, -h + c],
  ];
  const n = 220;
  const at: number[] = [];
  const normals: number[] = [];
  const faces: number[] = [];
  corners.forEach(([r0, y0], k) => {
    const [r1, y1] = corners[(k + 1) % corners.length];
    const l = Math.hypot(r1 - r0, y1 - y0);
    const [nr, ny] = [(y0 - y1) / l, (r1 - r0) / l];
    const start = at.length / 3;
    for (let i = 0; i <= n; i++) {
      const [cos, sin] = [Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI)];
      at.push(r0 * cos, y0, r0 * sin, r1 * cos, y1, r1 * sin);
      normals.push(nr * cos, ny, nr * sin, nr * cos, ny, nr * sin);
      const p = start + i * 2;
      if (i < n) faces.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  g.setIndex(faces);
  return g;
}

export class World {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(24, 1, 0.5, 1200);
  private shared: Record<string, IUniform>;
  private glass: Mesh;
  private frameRing: Mesh;
  private costs: number[][];
  private time = 0;
  private goal = 0;
  private pointer = new Vector2();
  private lean = new Vector2();
  private frame = 0;
  private last = 0;
  private level = 0;
  private settled = false;
  private before = 0;
  private sum = 0;
  private frames = 0;
  private ratio: number;
  private drawn = 0;
  private skipped = false;
  private tall = false;
  private width = 1;
  private height = 1;
  private look = new Vector3();
  private under = [0, 0];
  private turn = new Quaternion();
  private matrix = new Matrix4();

  constructor(
    private o: Options,
    private still: boolean
  ) {
    const touch = matchMedia("(pointer: coarse)").matches;
    const r = new WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer = r;
    const gl = r.getContext();
    const card = gl.getExtension("WEBGL_debug_renderer_info");
    const chip = card ? String(gl.getParameter(card.UNMASKED_RENDERER_WEBGL)) : "";
    this.level = !touch && SMALL.test(chip) ? 2 : 0;
    this.ratio = Math.min(devicePixelRatio, LEVELS[this.level].ratio);

    const { bill } = o;
    this.costs = bill.functions.map((f) => f.hourly);
    const [w, h] = touch ? [384, 320] : [640, 512];
    const cells = Uint16Array.from(relief(this.costs, w, h), DataUtils.toHalfFloat);
    const map = new DataTexture(cells, w, h, RGBAFormat, HalfFloatType);
    map.minFilter = map.magFilter = LinearFilter;
    map.needsUpdate = true;
    o.onLoad?.(0.35);

    const rows = logs(bill, touch);
    const strip = bill.functions.findIndex((f) => f.name === bill.found);
    const { hourly } = bill.functions[strip];
    const usual = [...hourly].sort((a, b) => a - b)[Math.floor(hourly.length / 2) - 1];
    const high = hourly.flatMap((c, i) => (c > usual * 2 ? [i] : []));
    this.shared = {
      uRelief: { value: map },
      uFibre: { value: fibre() },
      uCosts: { value: this.costs.flat() },
      uLogs: { value: rows.map },
      uName: { value: null },
      uNameAt: { value: new Vector4() },
      uLabels: { value: labels(bill, touch) },
      uWrong: { value: rows.wrong },
      uRows: { value: rows.rows },
      uAspect: { value: rows.aspect },
      uHot: { value: new Vector2(strip, 0) },
      uHotX: { value: new Vector2(hourX(high[0], hourly.length) - HOUR / 2, hourX(high[high.length - 1], hourly.length) + HOUR / 2) },
      uTime: { value: 0 },
      uSplit: { value: LEVELS[this.level].split },
      uHaze: { value: 0.0085 },
      uTags: { value: 1 },
      uQuiet: { value: 0 },
      uC: { value: new Vector3() },
      uAxis: { value: new Vector3(0, 1, 0) },
      uR: { value: 1 },
      uGrow: { value: 1 },
      uView: { value: new Vector2(1, 1) },
      uPixel: { value: 1 },
      uTurn: { value: new Matrix3() },
    };
    o.onLoad?.(0.6);
    const make = (vertexShader: string, fragmentShader: string) =>
      new ShaderMaterial({ uniforms: this.shared, vertexShader, fragmentShader });
    const paper = new Mesh(ground(), make(PAPER_VERTEX, PAPER_FRAGMENT));
    this.glass = new Mesh(lens(), make(GLASS_VERTEX, GLASS_FRAGMENT));
    this.frameRing = new Mesh(ring(), make(RING_VERTEX, RING_FRAGMENT));
    const air = new Mesh(new PlaneGeometry(2, 2), make(AIR_VERTEX, AIR_FRAGMENT));
    // Front to back, so that nothing is worked out behind the lens.
    this.frameRing.renderOrder = -2;
    this.glass.renderOrder = -1;
    air.renderOrder = 1;
    for (const m of [paper, this.glass, this.frameRing, air]) {
      m.frustumCulled = false;
      this.scene.add(m);
    }
    this.resize();
    addEventListener("resize", this.resize);
    addEventListener("pointermove", this.point, { passive: true });
    document.addEventListener("visibilitychange", this.wake);
  }

  /** Compile and upload everything behind the loading screen. */
  async ready() {
    await this.renderer.compileAsync(this.scene, this.camera);
    this.o.onLoad?.(0.9);
    this.draw();
    this.o.onLoad?.(1);
    this.wake();
  }

  resize = () => {
    // The canvas keeps its size when a phone's address bar slides, so nothing is rebuilt then.
    const { clientWidth, clientHeight } = this.o.canvas;
    if (clientWidth === this.width && clientHeight === this.height && this.ratio === this.drawn) return;
    this.width = clientWidth || innerWidth;
    this.height = clientHeight || innerHeight;
    this.drawn = this.ratio;
    const tall = this.width / this.height < 0.9;
    if (tall !== this.tall || !this.shared.uName.value) {
      this.tall = tall;
      this.shared.uName.value?.dispose();
      this.shared.uName.value = name(tall);
      this.shared.uNameAt.value.fromArray(tall ? NAME.tall : NAME.wide);
    }
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.shared.uView.value.set(this.width * this.ratio, this.height * this.ratio);
    this.shared.uPixel.value = this.ratio;
    this.camera.aspect = this.width / this.height;
    this.camera.fov = tall ? 34 : 24;
    this.shared.uHaze.value = tall ? 0.0056 : 0.0085;
    this.camera.updateProjectionMatrix();
    this.wake();
  };

  private point = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    this.pointer.set((e.clientX / this.width) * 2 - 1, (e.clientY / this.height) * 2 - 1);
  };

  /** Scene time from the scroll position. */
  seek(time: number) {
    this.goal = time;
    if (this.still) {
      this.time = time;
      this.wake();
    }
  }

  wake = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    } else if (!this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  private tick = (now: number) => {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (!this.still) {
      this.shared.uTime.value += dt;
      this.time += (this.goal - this.time) * (1 - Math.exp(-dt * 7));
      this.lean.lerp(this.pointer, 1 - Math.exp(-dt * 3));
      this.adapt(dt);
    }
    // With nothing but the lens's slow drift to show, every other frame is enough.
    const calm = Math.abs(this.goal - this.time) < 1e-4 && this.lean.distanceToSquared(this.pointer) < 1e-5;
    this.skipped = calm && !this.skipped;
    if (!this.skipped) this.draw();
    this.frame = this.still ? 0 : requestAnimationFrame(this.tick);
  };

  /** Step down when frames are slow. Step back if that did not help: then the limit is elsewhere. */
  private adapt(dt: number) {
    if (this.settled || dt >= 0.1) return;
    this.sum += dt;
    if (++this.frames < 45) return;
    const mean = this.sum / this.frames;
    this.sum = this.frames = 0;
    if (this.before && mean > this.before * 0.92) {
      this.settled = true;
      this.setLevel(this.level - 1);
    } else if (mean > 1 / 48 && this.level < LEVELS.length - 1) {
      this.before = mean;
      this.setLevel(this.level + 1);
    } else this.before = 0;
  }

  private setLevel(level: number) {
    this.level = level;
    this.ratio = Math.min(devicePixelRatio, LEVELS[level].ratio);
    this.shared.uSplit.value = LEVELS[level].split;
    this.resize();
  }

  /** For stills: an exact time, one frame, no clock. */
  pose(time: number) {
    cancelAnimationFrame(this.frame);
    this.frame = -1;
    this.time = this.goal = time;
    this.shared.uTime.value = 0;
    this.draw();
  }

  private draw() {
    const t = this.time;
    const clock = this.shared.uTime.value as number;
    const { camera, shared, tall } = this;
    const [ex, ey, ez] = eyeAt(t);
    const [lx, ly, lz] = lookAt(t);
    const [x, z, gap, radius] = lensAt(t);
    const start = 1 - step(0.3, 0.9, t);

    this.look.set(lx, ly, lz);
    camera.position.set(ex, ey, ez);
    // A tall window sees less from side to side, so the camera stands back and looks higher.
    if (tall) {
      // The whole width has to fit until the camera comes down, so narrower windows stand further back.
      const fit = clamp(0.47 / camera.aspect, 0.8, 1.15);
      const back = farAt(t) * (fit + (1 - fit) * step(1.95, 2.2, t));
      camera.position.sub(this.look).multiplyScalar(back).add(this.look);
      const [right, up] = asideAt(t);
      camera.position.x += right;
      this.look.x += right;
      this.look.y += up;
    } else if (camera.aspect < 1.6) {
      // The scene is laid out for a window of 16 by 10. A squarer one stands back to keep its width.
      camera.position.sub(this.look).multiplyScalar(1.6 / camera.aspect).add(this.look);
    }
    camera.lookAt(this.look);
    camera.updateMatrixWorld();

    // Over the name the lens goes where the pointer goes. After that it only leans.
    const reach = tall ? 0 : 0.3 + 6 * start;
    const lens = shared.uC.value as Vector3;
    lens.x = x * (tall && t < 0.7 ? 0.7 : 1) + this.lean.x * reach + Math.sin(clock * 0.5) * 0.14;
    lens.z = z + this.lean.y * reach * 0.25 + Math.cos(clock * 0.37) * 0.1;
    this.under = [lens.x, lens.z];
    lens.y = this.surface(lens.x, lens.z);
    // It stands between the eye and the spot it looks at, and faces the eye.
    const axis = shared.uAxis.value as Vector3;
    axis.copy(camera.position).sub(lens).normalize();
    lens.addScaledVector(axis, gap);
    axis.addScaledVector(UP, 0.16);
    axis.x += 0.03 * Math.sin(clock * 0.41);
    axis.normalize();
    // Never let the ring cut into the sheet.
    lens.y = Math.max(lens.y, 1.2 * radius * Math.sqrt(1 - axis.y * axis.y) + 0.35);
    shared.uR.value = radius;
    this.turn.setFromUnitVectors(UP, axis);
    for (const m of [this.glass, this.frameRing]) {
      m.position.copy(lens);
      m.quaternion.copy(this.turn);
      m.scale.setScalar(radius);
    }
    shared.uTurn.value.setFromMatrix4(this.matrix.makeRotationFromQuaternion(this.turn));
    shared.uHot.value.y = redAt(t);
    shared.uTags.value = step(0.35, 0.85, t);
    shared.uQuiet.value = step(2.95, 3.25, t) * (1 - step(3.97, 4.15, t));
    this.renderer.render(this.scene, camera);
    this.o.onFrame({
      time: t,
      strip: Math.floor(this.under[1] / STRIP + this.costs.length / 2),
      hour: Math.floor(this.under[0] / HOUR + this.costs[0].length / 2),
    });
  }

  /** The height of the paper around a spot, blended so that the lens glides over the ridges. */
  private surface(x: number, z: number) {
    let sum = 0;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) sum += heightAt(this.costs, x + i * 0.4, z + j * 0.35);
    return sum / 25;
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    removeEventListener("resize", this.resize);
    removeEventListener("pointermove", this.point);
    document.removeEventListener("visibilitychange", this.wake);
    this.scene.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) x?.dispose?.();
    });
    for (const k of ["uRelief", "uFibre", "uLogs", "uName", "uLabels"]) this.shared[k].value?.dispose();
    this.renderer.dispose();
  }
}
