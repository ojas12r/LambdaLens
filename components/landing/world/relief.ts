/** The sheet's shape. Hours run along x and functions along z. Height is what an hour cost. */
import { clamp } from "./timeline.ts";

export const HOUR = 2; // width of one hour
export const STRIP = 2.3; // depth of one function
export const DOLLAR = 0.125; // height of one dollar
export const HALF_X = 14; // the relief is worked out from -HALF_X to HALF_X
export const HALF_Z = 9.5;
/** Towards the sun: low and from the left, so every rise shows. */
export const SUN = [-0.74, 0.6, -0.3].map((n, _, a) => n / Math.hypot(...a)) as [number, number, number];

const smooth = (x: number) => x * x * (3 - 2 * x);

export const hourX = (hour: number, hours: number) => (hour + 0.5 - hours / 2) * HOUR;
export const stripZ = (strip: number, strips: number) => (strip + 0.5 - strips / 2) * STRIP;

/** Cost at any x: exact in the middle of each hour, eased in between, nothing past either end. */
function costAt(hourly: number[], x: number) {
  const h = x / HOUR + hourly.length / 2 - 0.5;
  if (h <= 0) return hourly[0] * smooth(clamp(1 + h / 0.95));
  if (h >= hourly.length - 1)
    return hourly[hourly.length - 1] * smooth(clamp(1 - (h - hourly.length + 1) / 0.95));
  const i = Math.floor(h);
  return hourly[i] + (hourly[i + 1] - hourly[i]) * smooth(h - i);
}

export function heightAt(costs: number[][], x: number, z: number) {
  const s = z / STRIP + costs.length / 2;
  const i = Math.floor(s);
  if (i < 0 || i >= costs.length) return 0;
  const across = Math.sin(Math.PI * (s - i)) ** 1.5;
  return costAt(costs[i], x) * DOLLAR * across;
}

/** For each texel: how much sun reaches it, the slope along x and z, and the height. */
export function relief(costs: number[][], w: number, h: number) {
  const height = new Float32Array(w * h);
  const xAt = (i: number) => ((i + 0.5) / w) * 2 * HALF_X - HALF_X;
  const zAt = (j: number) => ((j + 0.5) / h) * 2 * HALF_Z - HALF_Z;
  let top = 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      top = Math.max(top, (height[j * w + i] = heightAt(costs, xAt(i), zAt(j))));

  const at = (i: number, j: number) => height[clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)];
  const between = (x: number, y: number) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const [u, v] = [x - i, y - j];
    return (
      (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
      (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
    );
  };
  const [cw, ch] = [(2 * HALF_X) / w, (2 * HALF_Z) / h];
  const STEP = 0.16;
  const [dx, dy, dz] = [(SUN[0] * STEP) / cw, SUN[1] * STEP, (SUN[2] * STEP) / ch];
  const out = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const y = height[j * w + i];
      let light = 1;
      for (let k = 1; y + dy * k < top && light > 0; k++) {
        const clear = y + dy * k - between(i + dx * k, j + dz * k);
        light = Math.min(light, 0.5 + (clear * 5) / (k * STEP));
      }
      const [across, along] = [at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)];
      out.set([smooth(clamp(light)), across / (2 * cw), along / (2 * ch), y], (j * w + i) * 4);
    }
  return out;
}
