/** The camera and the lens on the demo page. The visitor holds the lens; the camera follows what is chosen. */
import { DOLLAR, HOUR, hourX, STRIP, stripZ } from "../scene/relief.ts";
import type { Shot, View } from "../scene/shot.ts";
import { clamp } from "../scene/timeline.ts";
import type { Bill } from "../../lib/bill/bill.ts";

export interface Aim {
  /** The last hour that counts as past. */
  now: number;
  span: number;
  /** Strip of the function that the detector returns, or -1. */
  found: number;
  /** Strip that is being looked at closely, or -1. */
  chosen: number;
  /** Strip that the list points at, or -1. */
  hinted: number;
  /** Whether the logs of the chosen one have errors worth red ink. */
  jumped: boolean;
  /** Share of the window that the words take on the left. */
  words: number;
}

const FOV = 24;
const WIDE = 2 * Math.tan((FOV * Math.PI) / 360);
const COUNT = 12;
const STRIPS = 7;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** The dearest of the last hours of a function: where its hill is highest. */
export function peak(bill: Bill, strip: number, now: number, span: number) {
  const from = Math.max(0, now - span + 1);
  const recent = bill.functions[strip].hourly.slice(from, now + 1);
  return from + recent.indexOf(Math.max(...recent));
}

/**
 * Where everything should be for this aim. `hand` is the spot under the pointer, or null. `sweep` is how far
 * the pointer is from the middle of the open side, from -1 to 1.
 */
export function aimAt(bill: Bill, a: Aim, view: View, hand: { x: number; z: number } | null, sweep: number): Shot {
  const phone = a.words === 0;
  const free = 1 - a.words;
  const at = (hour: number) => hourX(hour, COUNT);
  const last = at(a.now) + HOUR / 2;
  const middle = last - a.span * HOUR;
  const common = { fov: FOV, shift: a.words / 2, now: last, quietAt: [a.words + 0.22, a.words + 0.02] as const };

  if (a.chosen >= 0) {
    const hour = peak(bill, a.chosen, a.now, a.span);
    const [x, z] = [at(hour), stripZ(a.chosen, STRIPS)];
    const high = bill.functions[a.chosen].hourly[hour] * DOLLAR;
    const back = Math.max(1.04, 1.12 / (view.aspect * free));
    const look = [x + 0.1, high * 0.72, z + 0.55] as const;
    return {
      ...common,
      eye: [x - 0.35 * back, look[1] + 7.9 * back, look[2] + 9.3 * back],
      look: [...look],
      // Along the ridge, as far as the pointer is from the middle.
      lens: [clamp(x + sweep * (phone ? 2.4 : 1.7), -11, last - 0.6), z + 0.55, 2.6, 1.8],
      haze: 0.0085,
      red: a.jumped ? 1 : 0,
      marked: [a.chosen, middle, last],
      tags: 0,
      quiet: phone ? 0 : 1,
    };
  }

  // The whole sheet, with its names where there is room for them.
  const [left, right] = phone ? [-13, 13] : [-22.4, 13.6];
  const far = Math.max(((right - left) * 1.03) / (WIDE * view.aspect * free), 22.5 / WIDE);
  const mid = (left + right) / 2;
  const target = a.hinted >= 0 ? a.hinted : a.found;
  const rest =
    target >= 0
      ? { x: at(peak(bill, target, a.now, a.span)), z: stripZ(target, STRIPS) }
      : { x: Math.min(at(a.now), 8.6), z: stripZ(3, STRIPS) };
  const { x, z } = hand && a.hinted < 0 ? hand : rest;
  return {
    ...common,
    eye: [mid, far * 0.8, 0.6 + far * 0.6],
    look: [mid, 0, 0.6],
    lens: [x, z + 0.25, 3.4, 2.3],
    haze: 0.42 / far,
    red: a.found >= 0 ? 1 : 0,
    marked: [Math.max(0, a.found), middle, last],
    tags: 1,
    quiet: 0,
    spans: [middle - a.span * HOUR, middle, last],
  };
}

/** Eases from the last picture to the next one: the lens quickly, the camera slowly. */
export function ease(from: Shot, to: Shot, dt: number): { shot: Shot; calm: boolean } {
  const slow = 1 - Math.exp(-dt * 3.6);
  const quick = 1 - Math.exp(-dt * 9);
  const all = (a: readonly number[], b: readonly number[], k: number) => a.map((n, i) => mix(n, b[i], k));
  const moved =
    [...from.eye, ...from.look, ...from.lens, from.now!, from.red, from.quiet, from.tags].reduce(
      (sum, n, i) =>
        sum + Math.abs(n - [...to.eye, ...to.look, ...to.lens, to.now!, to.red, to.quiet, to.tags][i]),
      0
    ) + (from.spans && to.spans ? Math.abs(from.spans[1] - to.spans[1]) : 0);
  const same = from.marked![0] === to.marked![0];
  // Red ink never slides from one function to another. It fades, then comes up on the next.
  const red = same ? mix(from.red, to.red, quick) : mix(from.red, 0, 1 - Math.exp(-dt * 16));
  const hop = !same && red < 0.03;
  return {
    calm: moved < 2e-3 && same,
    shot: {
      ...to,
      eye: all(from.eye, to.eye, slow) as Shot["eye"],
      look: all(from.look, to.look, slow) as Shot["look"],
      lens: all(from.lens, to.lens, quick) as unknown as Shot["lens"],
      haze: mix(from.haze, to.haze, slow),
      shift: mix(from.shift!, to.shift!, slow),
      now: mix(from.now!, to.now!, quick),
      tags: mix(from.tags, to.tags, slow),
      quiet: mix(from.quiet, to.quiet, slow),
      red: hop ? 0 : red,
      marked: same
        ? [to.marked![0], mix(from.marked![1], to.marked![1], quick), mix(from.marked![2], to.marked![2], quick)]
        : hop
          ? to.marked
          : from.marked,
      spans: to.spans && from.spans ? (all(from.spans, to.spans, quick) as unknown as Shot["spans"]) : to.spans,
    },
  };
}

/** Which strip a spot on the sheet belongs to. */
export const stripAt = (z: number) => clamp(Math.floor(z / STRIP + STRIPS / 2), 0, STRIPS - 1);
