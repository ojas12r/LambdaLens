/** Where the camera and the lens are at each moment of the scroll. */
import { clamp, step, track, type Keys } from "../scene/timeline.ts";
import type { Shot, View } from "../scene/shot.ts";

type V3 = readonly [number, number, number];
/** The spot that the lens looks at, how far it stands off from it, and its radius. */
type Lens = readonly [x: number, z: number, gap: number, radius: number];

const EYE: Keys<V3> = [
  [0, [0, 25, 43]],
  [0.45, [0, 25, 41]],
  [1.0, [-2.8, 31, 55]],
  [1.75, [-2, 30, 54]],
  [2.15, [-19, 12.5, 25]],
  [2.95, [-14, 10.6, 23]],
  [3.3, [-1.1, 10, 5.9]],
  [3.95, [0, 9.8, 5.7]],
  [4.3, [22, 13, 23]],
  [4.95, [23, 13.3, 23.4]],
  [5.13, [17, 26, 78]],
];
const LOOK: Keys<V3> = [
  [0, [0, 0, 5.6]],
  [0.45, [0, 0, 4.6]],
  [1.0, [-2.5, 0, -4.4]],
  [1.75, [-2.1, 0, -4.6]],
  [2.15, [-0.5, 3.5, -1]],
  [2.95, [0.4, 3.5, -1.4]],
  [3.3, [-0.7, 1.5, -4]],
  [3.95, [0.5, 1.5, -4]],
  [4.3, [4.6, 3.5, -1]],
  [4.95, [4.2, 3.5, -1.2]],
  [5.13, [12, 0, 52]],
];
const LENS: Keys<Lens> = [
  [0, [2.4, 12.1, 3.4, 3.3]],
  [0.45, [-1.5, 11.6, 3.4, 3.3]],
  [1.0, [-9, -2.2, 3.6, 2.6]],
  [1.75, [8, -2.2, 3.6, 2.6]],
  [2.2, [-6, -4.2, 3.4, 1.8]],
  [2.62, [2.4, -4.2, 3.4, 1.8]],
  [2.95, [2.8, -4.2, 3.4, 1.8]],
  [3.35, [1.6, -4.05, 2.6, 1.9]],
  [3.95, [2.9, -4.05, 2.6, 1.9]],
  [4.3, [10.4, -4.4, 3.4, 2.2]],
  [4.92, [11, 3.4, 3.4, 2.2]],
];
export const eyeAt = (t: number) => track(t, EYE);
export const lookAt = (t: number) => track(t, LOOK);
export const lensAt = (t: number) => track(t, LENS);
/** How red the found function is printed. */
export const redAt = (t: number) =>
  track(t, [
    [2.48, 0],
    [2.66, 1],
    [3.98, 1],
    [4.25, 0],
  ]);
/** In a tall window: how many times further away the camera stands. */
export const farAt = (t: number) =>
  track(t, [
    [0, 1.62],
    [0.6, 1.62],
    [1.0, 1.42],
    [2.0, 1.42],
    [2.2, 1.5],
    [2.95, 1.5],
    [3.3, 0.84],
    [3.95, 0.84],
    [4.3, 1.45],
    [4.95, 1.45],
    [5.13, 1],
  ]);
/** In a tall window: how far to the right the camera moves, and how much higher it looks. */
export const asideAt = (t: number) =>
  track<readonly [number, number]>(t, [
    [0, [0, 0]],
    [0.6, [0, 0]],
    [1.0, [3.4, 7]],
    [1.8, [3.4, 7]],
    [2.2, [1.5, 4.5]],
    [2.95, [1.5, 4.5]],
    [3.3, [1.1, 1.7]],
    [3.56, [1.1, 1.7]],
    [3.68, [1.1, 2.2]],
    [3.95, [1.1, 2.2]],
    [4.3, [1.5, 4.5]],
    [4.9, [1.5, 4.5]],
    [5.13, [0, 0]],
  ]);

/** The whole picture at one moment of the scroll. */
export function shotAt(t: number, { tall, aspect, lean }: View): Shot {
  const eye = [...eyeAt(t)] as [number, number, number];
  const look = [...lookAt(t)] as [number, number, number];
  const [x, z, gap, radius] = lensAt(t);
  // A tall window sees less from side to side, so the camera stands back and looks higher. The whole
  // width has to fit until the camera comes down, so narrower windows stand further back still.
  const fit = clamp(0.47 / aspect, 0.8, 1.15);
  // Otherwise the scene is laid out for 16 by 10. A squarer window stands back to keep its width.
  const back = tall ? farAt(t) * (fit + (1 - fit) * step(1.95, 2.2, t)) : Math.max(1, 1.6 / aspect);
  for (let i = 0; i < 3; i++) eye[i] = look[i] + (eye[i] - look[i]) * back;
  if (tall) {
    const [right, up] = asideAt(t);
    eye[0] += right;
    look[0] += right;
    look[1] += up;
  }
  // Over the name the lens goes where the pointer goes. After that it only leans.
  const reach = tall ? 0 : 0.3 + 6 * (1 - step(0.3, 0.9, t));
  return {
    eye,
    look,
    lens: [x * (tall && t < 0.7 ? 0.7 : 1) + lean[0] * reach, z + lean[1] * reach * 0.25, gap, radius],
    fov: tall ? 34 : 24,
    haze: tall ? 0.0056 : 0.0085,
    red: redAt(t),
    tags: step(0.35, 0.85, t),
    quiet: step(2.95, 3.25, t) * (1 - step(3.97, 4.15, t)),
  };
}
