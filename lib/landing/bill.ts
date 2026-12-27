/** Everything the front page says about the sample bill, worked out by the code that finds spikes. */
import { compareWindows, findSpike, isSpike, nameOf, parseCurCsv } from "../ingest/spikes.ts";

export interface FunctionBill {
  name: string;
  /** Cost in dollars for each hour, oldest first. */
  hourly: number[];
  total: number;
}
export interface Change {
  name: string;
  before: number;
  after: number;
  percent: number;
}
export interface Bill {
  /** The start of each hour, such as "01:00". */
  hours: string[];
  /** Dearest first, which is also back to front on the page. */
  functions: FunctionBill[];
  total: number;
  /** The functions whose last six hours cost much more than the six before, fastest growth first. */
  jumped: Change[];
  /** The one that LambdaLens reports. */
  found: string;
  /** How many it reports for the last hour alone. */
  lastHour: number;
}

const cents = (n: number) => Math.round(n * 100) / 100;

export function readBill(csv: string): Bill {
  const rows = parseCurCsv(csv);
  const times = [...new Set(rows.map((r) => r.timestamp.getTime()))].sort((a, b) => a - b);
  const ids = [...new Set(rows.map((r) => r.resourceId))];
  const functions = ids
    .map((id) => {
      const hourly = times.map(
        (t) => rows.find((r) => r.resourceId === id && r.timestamp.getTime() === t)?.cost ?? 0
      );
      return { name: nameOf(id), hourly, total: cents(hourly.reduce((a, b) => a + b, 0)) };
    })
    .sort((a, b) => b.total - a.total);
  const jumped = compareWindows(rows, 6)
    .filter(isSpike)
    .sort((a, b) => b.percent - a.percent)
    .map((g) => ({
      name: g.functionName,
      before: cents(g.previous),
      after: cents(g.current),
      percent: Math.round(g.percent),
    }));
  return {
    hours: times.map((t) => new Date(t).toISOString().slice(11, 16)),
    functions,
    total: cents(functions.reduce((a, f) => a + f.total, 0)),
    jumped,
    found: findSpike(rows, 6)!.functionName,
    lastHour: compareWindows(rows, 1).filter(isSpike).length,
  };
}
