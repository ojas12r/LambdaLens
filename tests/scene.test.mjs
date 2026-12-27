import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { asideAt, eyeAt, farAt, lensAt, lookAt, redAt } from "../components/landing/world/path.ts";
import { DOLLAR, heightAt, HOUR, hourX, STRIP, stripZ } from "../components/landing/world/relief.ts";
import { chapterTime } from "../components/landing/world/timeline.ts";
import { readBill } from "../lib/landing/bill.ts";
import { LINES_EACH, LOGS } from "../lib/landing/logs.ts";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const bill = readBill(await read("../scripts/localstack/data/cost_and_usage_report.csv"));
const costs = bill.functions.map((f) => f.hourly);

test("the paper is as high as each hour cost", () => {
  costs.forEach((hourly, s) =>
    hourly.forEach((cost, h) => {
      const y = heightAt(costs, hourX(h, hourly.length), stripZ(s, costs.length));
      assert.ok(Math.abs(y - cost * DOLLAR) < 1e-9);
    })
  );
});

test("the lens is over the function that was found when the page names it", () => {
  for (const t of [2.62, 2.9, 3.4, 3.9]) {
    const [x, z] = lensAt(t);
    const strip = Math.floor(z / STRIP + costs.length / 2);
    assert.equal(bill.functions[strip].name, bill.found);
    assert.ok(costs[strip][Math.floor(x / HOUR + 6)] > 15, "during its spike");
    assert.ok(redAt(t) > 0.9 || t < 2.65);
  }
});

test("scrolling back gives the same time and place", () => {
  const tops = [0, 100, 400, 1000];
  assert.equal(chapterTime(tops, 250), 1.5);
  assert.equal(chapterTime(tops, 5000), 3);
  for (const at of [eyeAt, lookAt, lensAt, asideAt, farAt]) assert.deepEqual(at(2.37), at(2.37));
});

test("the printed lines are the ones that the seed script writes", async () => {
  const seed = await read("../scripts/localstack/seed.mjs");
  // Turn each `text ${value}` in the script into a pattern.
  const patterns = [...seed.matchAll(/message: `([^`]*)`/g)].map(([, text]) => {
    const parts = text.replaceAll("\\t", " ").split(/\$\{(?:[^{}]|\{[^{}]*\})*\}/);
    return new RegExp(`^${parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".+")}$`);
  });
  assert.deepEqual(Object.keys(LOGS).sort(), bill.functions.map((f) => f.name).sort());
  for (const lines of Object.values(LOGS)) {
    assert.equal(lines.length, LINES_EACH);
    for (const line of lines) assert.ok(patterns.some((p) => p.test(line)), line);
  }
});
