/** Finds the function whose cost grew the most. No AWS here, so it can be tested and reused. */
export interface CurRow {
  resourceId: string;
  cost: number;
  timestamp: Date;
  productCode: string;
}

export interface Growth {
  resourceId: string;
  functionName: string;
  current: number;
  previous: number;
  /** Growth in percent. A function with no earlier cost counts as 100. */
  percent: number;
}

/** Growth below this, or a cost at or below this, is not worth waking anyone for. */
export const MIN_PERCENT = 50;
export const MIN_COST = 1;

const HOUR = 3_600_000;

export function parseCurCsv(csv: string): CurRow[] {
  return csv
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => {
      const [resourceId, cost, timestamp, productCode] = line.split(",");
      return {
        resourceId: resourceId.trim(),
        cost: parseFloat(cost),
        timestamp: new Date(timestamp.trim()),
        productCode: productCode.trim(),
      };
    });
}

export const nameOf = (resourceId: string) => resourceId.split("function:")[1] ?? resourceId;

/**
 * Compares the last `hours` hourly rows of each Lambda function with the same number before them.
 * The newest row stands in for "now", because a saved report has fixed dates.
 */
export function compareWindows(rows: CurRow[], hours: number): Growth[] {
  const lambda = rows.filter((r) => r.productCode === "AWSLambda");
  const newest = Math.max(...lambda.map((r) => r.timestamp.getTime()));
  const sums = new Map<string, { current: number; previous: number }>();
  for (const { resourceId, cost, timestamp } of lambda) {
    const age = (newest - timestamp.getTime()) / HOUR;
    const sum = sums.get(resourceId) ?? { current: 0, previous: 0 };
    // A row covers one hour, so `hours` rows have an age from 0 up to, but not including, `hours`.
    if (age < hours) sum.current += cost;
    else if (age < hours * 2) sum.previous += cost;
    sums.set(resourceId, sum);
  }
  return [...sums].map(([resourceId, { current, previous }]) => ({
    resourceId,
    functionName: nameOf(resourceId),
    current,
    previous,
    percent: previous > 0 ? ((current - previous) / previous) * 100 : 100,
  }));
}

export const isSpike = (g: Growth) => g.current > MIN_COST && g.percent >= MIN_PERCENT;

export function findSpike(rows: CurRow[], hours: number): Growth | null {
  const spikes = compareWindows(rows, hours).filter(isSpike);
  return spikes.sort((a, b) => b.percent - a.percent)[0] ?? null;
}
