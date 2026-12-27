/** What the scene needs to draw one frame. The pages work it out; the scene only draws it. */
export type V3 = [number, number, number];

export interface View {
  /** Taller than it is wide, like a phone. */
  tall: boolean;
  aspect: number;
  /** The mouse, from -1 to 1 each way, eased. */
  lean: readonly [number, number];
}

export interface Shot {
  eye: V3;
  look: V3;
  /** The spot on the sheet that the lens looks at (x, z), how far it stands off from it, its radius. */
  lens: readonly [number, number, number, number];
  fov: number;
  haze: number;
  /** How red the marked function is, from 0 to 1. */
  red: number;
  /** Which function that is, and between which x. Left out: the found one, during its spike. */
  marked?: readonly [strip: number, from: number, to: number];
  /** How visible the printed names and costs are. */
  tags: number;
  /** How far the print steps back on the left, where words stand. */
  quiet: number;
  /** Where that begins and where it is complete, as shares of the width. */
  quietAt?: readonly [number, number];
  /** Move the picture right, as a share of the window's width. */
  shift?: number;
  /** Nothing is printed after this x yet. */
  now?: number;
  /** Two spans to mark along the front edge: from, between, to. */
  spans?: readonly [number, number, number];
}
