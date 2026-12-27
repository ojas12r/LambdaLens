/** What is printed on the sheet, drawn once with the page's own fonts. */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, type Texture } from "three";
import type { Bill } from "@/lib/bill/bill";
import { LINES_EACH, LOGS } from "@/lib/bill/logs";
import { hourX, stripZ } from "./relief.ts";

export const SANS = '"Host Grotesk Variable"';
export const MONO = '"Sometype Mono Variable"';
/** Where the name and the labels lie: left, top, width, depth. */
export const NAME = {
  wide: [-11.6, 9.2, 23.2, 6.2],
  tall: [-7.2, 8.9, 14.4, 13.4],
} as const;
export const LABELS = [-24, -9, 48, 20] as const;

function board(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff";
  return g;
}

function texture(g: CanvasRenderingContext2D, sharp: number): Texture {
  const t = new CanvasTexture(g.canvas);
  t.flipY = false;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = sharp;
  return t;
}

/** One row for each kind of log line, repeated so that it fills the row and meets itself. */
export function logs(bill: Bill, small: boolean) {
  const rows = bill.functions.flatMap((f) => LOGS[f.name] ?? Array(LINES_EACH).fill(f.name));
  const [w, h] = small ? [2048, 32] : [4096, 56];
  const g = board(w, h * rows.length);
  g.textBaseline = "alphabetic";
  rows.forEach((text, i) => {
    g.save();
    g.beginPath();
    g.rect(0, i * h, w, h);
    g.clip();
    g.font = `560 ${h * 0.86}px ${MONO}, monospace`;
    const unit = g.measureText(text + "    ").width;
    const times = Math.max(1, Math.round(w / unit));
    g.setTransform(w / (unit * times), 0, 0, 1, 0, i * h);
    for (let k = 0; k < times; k++) g.fillText(text, k * unit, h * 0.76);
    g.restore();
  });
  const t = texture(g, 8);
  t.wrapS = RepeatWrapping;
  return { map: t, rows: rows.length, aspect: w / h, wrong: rows.map((r) => (/^ERROR/.test(r) ? 1 : 0)) };
}

/** The name. It is stretched along the sheet, because it is always seen at a slant. */
export function name(tall: boolean) {
  const [, , w, d] = tall ? NAME.tall : NAME.wide;
  const g = board(tall ? 2048 : 4096, Math.round(((tall ? 2048 : 4096) * d) / w));
  const words = tall ? ["Lambda", "Lens"] : ["LambdaLens"];
  g.font = `640 1000px ${SANS}, sans-serif`;
  g.letterSpacing = "-46px";
  const line = g.canvas.height / words.length;
  // A hair inside the edges, so the sides of the letters are not cut off.
  const size = (g.canvas.width * 0.985) / (g.measureText(words[0]).width - 46);
  words.forEach((word, i) => {
    // From the top of the L to the line it stands on is 0.7 of the size.
    g.setTransform(size, 0, 0, (line * 0.93) / 722, g.canvas.width * 0.006, line * (i + 0.965));
    g.fillText(word, -72, 0);
  });
  return texture(g, 16);
}

export function labels(bill: Bill, small: boolean, print: "both" | "names" | "hours") {
  const [x0, z0, w] = LABELS;
  const k = (small ? 2048 : 4096) / w;
  const g = board(w * k, LABELS[3] * k);
  const put = (text: string, x: number, z: number, size: number, align: CanvasTextAlign) => {
    g.font = `560 ${100}px ${SANS}, sans-serif`;
    g.textAlign = align;
    g.setTransform((size * k) / 100, 0, 0, (size * k * 1.25) / 100, (x - x0) * k, (z - z0) * k);
    g.fillText(text, 0, 0);
  };
  const n = bill.functions.length;
  bill.functions.forEach((f, i) => {
    if (!f.name) return;
    if (print !== "hours") put(f.name, -13.1, stripZ(i, n) + 0.28, 0.74, "right");
    if (print === "both") put(`$${f.total.toFixed(2)}`, 13.1, stripZ(i, n) + 0.28, 0.74, "left");
  });
  bill.hours.forEach((h, i) => (print !== "hours" || i % 2) && put(h, hourX(i, bill.hours.length), 8.76, print === "hours" ? 0.8 : 0.5, "center"));
  return texture(g, 16);
}
