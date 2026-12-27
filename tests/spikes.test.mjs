import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { compareWindows, findSpike, isSpike, parseCurCsv } from "../lib/ingest/spikes.ts";
import { readBill } from "../lib/landing/bill.ts";

const csv = await readFile(new URL("../scripts/localstack/data/cost_and_usage_report.csv", import.meta.url), "utf8");
const rows = parseCurCsv(csv);
const HOUR = 3_600_000;

/** The rule as it was: "current" began `hours` before the newest row and included it, one row too many. */
function oldAlarms(hours) {
  const newest = Math.max(...rows.map((r) => r.timestamp));
  const sums = {};
  for (const r of rows) {
    const age = (newest - r.timestamp) / HOUR;
    const sum = (sums[r.resourceId] ??= { now: 0, before: 0 });
    if (age <= hours) sum.now += r.cost;
    else if (age <= hours * 2) sum.before += r.cost;
  }
  return Object.values(sums).filter((s) => s.now > 1 && (s.now - s.before) / s.before >= 0.5).length;
}

test("both windows hold the same number of hours", () => {
  const flat = Array.from({ length: 12 }, (_, i) => ({
    resourceId: "arn:aws:lambda:x:1:function:steady",
    cost: 2,
    timestamp: new Date(i * HOUR),
    productCode: "AWSLambda",
  }));
  for (const hours of [1, 2, 6]) {
    const [g] = compareWindows(flat, hours);
    assert.equal(g.current, 2 * hours);
    assert.equal(g.previous, 2 * hours);
    assert.equal(g.percent, 0);
  }
  assert.equal(findSpike(flat, 6), null);
});

test("steady functions raise no alarm in the last hour, and used to raise four", () => {
  assert.equal(oldAlarms(1), 4);
  assert.equal(compareWindows(rows, 1).filter(isSpike).length, 0);
});

test("it reports the function that grew the most, not the dearest", () => {
  const spike = findSpike(rows, 6);
  assert.equal(spike.functionName, "data-pipeline-etl");
  assert.equal(Math.round(spike.percent), 250);
});

test("a new function counts as 100% growth, and other services are left out", () => {
  const one = { resourceId: "function:new", cost: 5, timestamp: new Date(0), productCode: "AWSLambda" };
  assert.equal(findSpike([one], 6).percent, 100);
  assert.equal(compareWindows([one, { ...one, resourceId: "bucket", productCode: "AmazonS3" }], 6).length, 1);
});

test("the page's words match the bill", () => {
  const bill = readBill(csv);
  assert.equal(bill.total, 418.6);
  assert.equal(bill.functions.length, 7);
  assert.equal(bill.hours.length, 12);
  assert.equal(bill.jumped.length, 3);
  assert.equal(bill.lastHour, 0);
  // "cost more, but it was already the most expensive"
  const early = bill.functions.map((f) => f.hourly.slice(0, 6).reduce((a, b) => a + b));
  assert.equal(early.indexOf(Math.max(...early)), 0);
  assert.notEqual(bill.functions[0].name, bill.found);
});
