/** A bill as the pages show it, worked out by the code that finds spikes. */
import { compareWindows, findSpike, isSpike, nameOf, parseCurCsv, type CurRow, type Growth } from "../ingest/spikes.ts";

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
  /** Dearest first, which is also back to front on the sheet. */
  functions: FunctionBill[];
  total: number;
  /** The functions whose last six hours cost much more than the six before, fastest growth first. */
  jumped: Change[];
  /** The one that LambdaLens reports. */
  found: string | null;
  /** How many it reports for the last hour alone. */
  lastHour: number;
}

/** The sheet has room for this much. */
export const STRIPS = 7;
export const HOURS = 12;
const HOUR = 3_600_000;

const cents = (n: number) => Math.round(n * 100) / 100;
const change = (g: Growth): Change => ({
  name: g.functionName,
  before: cents(g.previous),
  after: cents(g.current),
  percent: Math.round(g.percent),
});

/** The last twelve hours of the seven dearest functions. Empty places are filled with nothing. */
export function makeBill(rows: CurRow[]): Bill {
  const lambda = rows.filter((r) => r.productCode === "AWSLambda");
  const newest = Math.floor(Math.max(...lambda.map((r) => r.timestamp.getTime())) / HOUR);
  const costs = new Map<string, number[]>();
  for (const { resourceId, cost, timestamp } of lambda) {
    const hour = Math.floor(timestamp.getTime() / HOUR) - newest + HOURS - 1;
    const hourly = costs.get(resourceId) ?? Array<number>(HOURS).fill(0);
    if (hour >= 0) hourly[hour] += cost;
    costs.set(resourceId, hourly);
  }
  const functions = [...costs]
    .map(([id, hourly]) => ({ name: nameOf(id), hourly, total: cents(hourly.reduce((a, b) => a + b, 0)) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, STRIPS);
  while (functions.length < STRIPS) functions.push({ name: "", hourly: Array(HOURS).fill(0), total: 0 });
  return {
    hours: Array.from({ length: HOURS }, (_, i) =>
      new Date((newest - HOURS + 1 + i) * HOUR).toISOString().slice(11, 16)
    ),
    functions,
    total: cents(functions.reduce((a, f) => a + f.total, 0)),
    jumped: compareWindows(rows, 6)
      .filter(isSpike)
      .sort((a, b) => b.percent - a.percent)
      .map(change),
    found: findSpike(rows, 6)?.functionName ?? null,
    lastHour: compareWindows(rows, 1).filter(isSpike).length,
  };
}

export const readBill = (csv: string) => makeBill(parseCurCsv(csv));

export interface Check {
  /** In the order of the sheet. */
  changes: (Change & { spike: boolean })[];
  found: Change | null;
}

/** Runs the detector as if the hour `now` had just ended, comparing `span` hours with the `span` before. */
export function check(bill: Bill, now: number, span: number): Check {
  const rows = bill.functions.flatMap((f) =>
    f.name
      ? f.hourly.slice(0, now + 1).map((cost, i) => ({
          resourceId: f.name,
          cost,
          timestamp: new Date(i * HOUR),
          productCode: "AWSLambda",
        }))
      : []
  );
  const growth = compareWindows(rows, span);
  const found = findSpike(rows, span);
  return { changes: growth.map((g) => ({ ...change(g), spike: isSpike(g) })), found: found && change(found) };
}

/** The longest span that has as many hours before it. */
export const longest = (now: number) => Math.floor((now + 1) / 2);

/** The first hour that cost much more than the hour before it, or null. */
export function firstJump(bill: Bill): number | null {
  for (let now = 1; now < bill.hours.length; now++) if (check(bill, now, 1).found) return now;
  return null;
}
