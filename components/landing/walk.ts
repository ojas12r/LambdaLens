/** Joins the page to the scene: scroll in, words and the lens's reading out. */
import Lenis from "lenis";
import type { Bill } from "@/lib/bill/bill";
import { shotAt } from "./path.ts";
import { MONO, SANS } from "../scene/print.ts";
import { chapterTime, clamp, step } from "../scene/timeline.ts";

const dollars = (n: number) => `$${n.toFixed(2)}`;

export async function walk(root: HTMLElement, bill: Bill, onReady: () => void): Promise<() => void> {
  const page = document.documentElement;
  const slot = (name: string) => root.querySelector<HTMLElement>(`[data-${name}]`)!;
  const [load, amount, what] = ["load", "amount", "what"].map(slot);
  const chapters = [...root.querySelectorAll<HTMLElement>("[data-chapter]")];
  const beats = [...root.querySelectorAll<HTMLElement>("[data-from]")].map((el) => ({
    el,
    from: Number(el.dataset.from),
    to: Number(el.dataset.to),
    shown: false,
  }));

  const [{ World }] = await Promise.all([
    import("../scene/World.ts"),
    // The print is drawn with these, so they have to be here first.
    document.fonts.load(`640 20px ${SANS}`),
    document.fonts.load(`560 20px ${MONO}`),
  ]);
  let told = "";
  const tell = (strip: number, hour: number) => {
    const f = bill.functions[strip];
    const cost = f?.hourly[hour];
    const text = cost === undefined ? "" : `${f.name}, ${bill.hours[hour]}`;
    if (text === told && told) return;
    told = text;
    amount.textContent = dollars(cost ?? bill.total);
    what.textContent = text || `${bill.functions.length} functions, ${bill.hours.length} hours`;
  };

  // Scrolling sets the time, and the time sets everything else.
  let time = 0;
  let goal = 0;
  const world = new World(
    {
      canvas: root.querySelector("canvas")!,
      bill,
      title: true,
      print: "both",
      shot(dt, view) {
        time += (goal - time) * (1 - Math.exp(-dt * 7));
        return { ...shotAt(time, view), calm: Math.abs(goal - time) < 1e-4 };
      },
      onLoad: (part) => (load.textContent = dollars(bill.total * part)),
      onFrame({ strip, hour }) {
        page.classList.toggle("named", time > 0.75);
        page.classList.toggle("landed", time > 5.05);
        page.classList.toggle("busy", time > 3.12 && time < 4.08);
        for (const b of beats) {
          const now = time > b.from && time < b.to;
          if (now !== b.shown) {
            b.shown = now;
            b.el.classList.toggle("on", now);
          }
          if (!now) continue;
          const k = clamp((time - b.from) / (b.to - b.from));
          b.el.style.setProperty("--in", b.from < 0 ? "1" : step(0, 0.3, k).toFixed(3));
          b.el.style.setProperty("--out", step(0.88, 1, k).toFixed(3));
        }
        tell(strip, hour);
      },
    },
    false
  );
  if (process.env.NODE_ENV !== "production") Object.assign(window, { world });
  await world.ready();
  page.classList.add("live");

  const lenis = new Lenis({ lerp: 0.1, anchors: true });
  let tops: number[] = [];
  const scroll = () => {
    goal = chapterTime(tops, scrollY);
  };
  const measure = () => {
    tops = chapters.map((c) => c.offsetTop);
    tops.push(Math.max(tops[tops.length - 1] + 1, page.scrollHeight - innerHeight));
    scroll();
  };
  let frame = requestAnimationFrame(function run(now) {
    lenis.raf(now);
    frame = requestAnimationFrame(run);
  });
  const watch = new ResizeObserver(measure);
  watch.observe(document.body);
  addEventListener("scroll", scroll, { passive: true });
  measure();
  onReady();

  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    removeEventListener("scroll", scroll);
    lenis.destroy();
    world.dispose();
    page.classList.remove("live", "named", "landed", "busy");
  };
}
