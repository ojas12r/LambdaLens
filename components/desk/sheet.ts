/** Joins the demo page to the scene: aims and pointer in, the reading under the lens out. */
import type { Bill } from "@/lib/bill/bill";
import { MONO, SANS } from "../scene/print.ts";
import type { Shot } from "../scene/shot.ts";
import { aimAt, ease, stripAt, type Aim } from "./director.ts";

type Request = Omit<Aim, "words">;
export interface Sheet {
  aim: (next: Request) => void;
  close: () => void;
}

export async function openSheet(o: {
  canvas: HTMLCanvasElement;
  panel: HTMLElement;
  bill: Bill;
  aim: Request;
  onChoose: (strip: number) => void;
  onUnder: (spot: { strip: number; hour: number } | null) => void;
}): Promise<Sheet> {
  const { canvas, panel } = o;
  const [{ World }] = await Promise.all([
    import("../scene/World.ts"),
    document.fonts.load(`560 20px ${SANS}`),
    document.fonts.load(`560 20px ${MONO}`),
  ]);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const beside = matchMedia("(min-width: 900px)");
  let aim = o.aim;
  let hand: { x: number; z: number } | null = null;
  let sweep = 0;
  let shown: Shot | null = null;
  let told = "";

  const words = () => (beside.matches ? panel.getBoundingClientRect().right / canvas.clientWidth : 0);
  let share = words();
  const world = new World(
    {
      canvas,
      bill: o.bill,
      title: false,
      print: beside.matches ? "names" : "hours",
      shot(dt, view) {
        const to = aimAt(o.bill, { ...aim, words: share }, view, hand, sweep);
        if (!shown) {
          shown = to;
          return to;
        }
        const next = ease(shown, to, dt);
        shown = next.shot;
        return { ...next.shot, calm: next.calm };
      },
      onFrame({ strip, hour }) {
        // Up close the lens never leaves its function.
        const spot = { strip: aim.chosen >= 0 ? aim.chosen : strip, hour: Math.min(11, Math.max(0, hour)) };
        const key = `${spot.strip} ${spot.hour}`;
        if (key === told) return;
        told = key;
        o.onUnder(strip >= 0 && strip < 7 ? spot : null);
      },
    },
    still
  );
  await world.ready();
  if (process.env.NODE_ENV !== "production") Object.assign(window, { world });

  const move = (e: PointerEvent) => {
    hand = aim.chosen >= 0 ? null : world.pick(e.clientX, e.clientY);
    canvas.style.cursor = hand ? "pointer" : "";
    const left = share * canvas.clientWidth;
    sweep = ((e.clientX - left) / (canvas.clientWidth - left)) * 2 - 1;
    if (still) world.wake();
  };
  const leave = () => {
    hand = null;
    sweep = 0;
    if (still) world.wake();
  };
  const click = (e: MouseEvent) => {
    if (aim.chosen >= 0) return;
    const at = world.pick(e.clientX, e.clientY);
    if (at) o.onChoose(stripAt(at.z));
  };
  const resize = () => {
    share = words();
    world.resize();
    world.wake();
  };
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerdown", move);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("click", click);
  const watch = new ResizeObserver(resize);
  watch.observe(canvas);
  watch.observe(panel);

  return {
    aim(next) {
      if (next.chosen !== aim.chosen) sweep = 0;
      aim = next;
      if (aim.chosen >= 0) {
        hand = null;
        canvas.style.cursor = "";
      }
      if (still) world.wake();
    },
    close() {
      watch.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", move);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("click", click);
      world.dispose();
    },
  };
}
