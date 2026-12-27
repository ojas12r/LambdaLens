import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { aimAt, ease, peak, stripAt } from "../components/desk/director.ts";
import { hourX, stripZ } from "../components/scene/relief.ts";
import { check, firstJump, longest, makeBill, readBill } from "../lib/bill/bill.ts";
import { FINDINGS, SLOW_RUN } from "../lib/bill/findings.ts";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const bill = readBill(await read("../scripts/localstack/data/cost_and_usage_report.csv"));
const last = bill.hours.length - 1;

test("the demo's check gives what the front page says", () => {
  const { found, changes } = check(bill, last, 6);
  assert.deepEqual(found, bill.jumped[0]);
  assert.equal(changes.filter((c) => c.spike).length, bill.jumped.length);
  assert.equal(check(bill, last, 1).found, null);
});

test("going back in time leaves later hours out", () => {
  const first = firstJump(bill);
  assert.equal(bill.hours[first], "06:00");
  const image = check(bill, first, 1).changes.find((c) => c.name === "image-processor-prod");
  assert.deepEqual([image.before, image.after], [4.5, 24.8]);
  for (let now = 1; now <= last; now++) assert.ok(2 * longest(now) <= now + 1);
});

test("every function that can jump in the demo has an explanation", () => {
  for (let now = 1; now <= last; now++)
    for (const span of [1, 2, 3, 6])
      if (span <= longest(now))
        for (const c of check(bill, now, span).changes) if (c.spike) assert.ok(FINDINGS[c.name], c.name);
});

test("the evidence counts the runs that the seed script makes fail", async () => {
  const seed = await read("../scripts/localstack/seed.mjs");
  assert.match(seed, /for \(let i = 0; i < 8; i\+\+\)/);
  for (const [name, finding] of Object.entries(FINDINGS)) {
    const failing = seed.match(new RegExp(`case "${name}":\\s+if \\(i < (\\d)\\)`))[1];
    assert.ok(finding.evidence.startsWith(`${failing} of its 8 `), name);
  }
});

test("the steps of the slow run follow one another", () => {
  for (let i = 1; i < SLOW_RUN.length; i++)
    assert.equal(SLOW_RUN[i].start, SLOW_RUN[i - 1].start + SLOW_RUN[i - 1].length);
});

test("a small account still fills the sheet", () => {
  const one = [{ resourceId: "function:only", cost: 2, timestamp: new Date("2026-01-01T05:00Z"), productCode: "AWSLambda" }];
  const small = makeBill(one);
  assert.equal(small.functions.length, 7);
  assert.ok(small.functions.every((f) => f.hourly.length === 12));
  assert.equal(small.hours[11], "05:00");
  assert.equal(small.functions[0].hourly[11], 2);
});

const aim = { now: last, span: 6, found: 1, chosen: -1, hinted: -1, jumped: true, words: 0.35 };
const view = { tall: false, aspect: 1.6, lean: [0, 0] };

test("the lens rests on what was found, and goes where the hand goes", () => {
  const [x, z] = aimAt(bill, aim, view, null, 0).lens;
  assert.equal(stripAt(z), 1);
  assert.equal(x, hourX(peak(bill, 1, last, 6), 12));
  assert.equal(aimAt(bill, aim, view, { x: -3, z: stripZ(5, 7) }, 0).lens[0], -3);
  assert.equal(stripAt(aimAt(bill, { ...aim, chosen: 4 }, view, null, 1).lens[1]), 4);
});

test("the picture settles on its aim, and red ink never slides between functions", () => {
  let shot = aimAt(bill, aim, view, null, 0);
  const to = aimAt(bill, { ...aim, now: 5, span: 1, found: 0 }, view, null, 0);
  let calm = false;
  for (let i = 0; i < 600 && !calm; i++) {
    const before = shot.marked[0];
    const next = ease(shot, to, 1 / 60);
    if (next.shot.marked[0] !== before) assert.equal(next.shot.red, 0);
    ({ shot, calm } = next);
  }
  assert.ok(calm);
  assert.equal(shot.marked[0], 0);
  assert.ok(Math.abs(shot.red - 1) < 0.01);
});
