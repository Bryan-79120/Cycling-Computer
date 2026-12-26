import { test, expect } from "vitest";
import "fake-indexeddb/auto";
import {
  start,
  transition,
  elapsed,
  sample,
  distance,
  defaults,
  average,
  summary,
  units,
  splits,
  valid,
} from "../src/model";
import {
  record,
  points,
  load,
  restore,
  exportData,
  remove,
} from "../src/storage";
import { remaining } from "../src/routes";
const fix = (t: number, lon = 0, speed = 5) => ({
  t,
  lat: 0,
  lon,
  accuracy: 4,
  speed,
});
test("distance, unit conversion and route projection", () => {
  const a = fix(0),
    b = fix(1, 1);
  expect(distance(a, b)).toBeCloseTo(111194.93, 1);
  expect(remaining([a, b], fix(0, 0.5)).remaining).toBeCloseTo(
    distance(a, b) / 2,
  );
  expect(units(true).factor * 1.609344).toBe(1);
});
test("elapsed includes a pause, movement excludes it and gaps", () => {
  let r = sample(start(0), fix(1000), defaults);
  r = sample(r, fix(3000, 0.0001), defaults);
  r = transition(r, "paused", 4000);
  expect(sample(r, fix(6000, 0.0002), defaults)).toBe(r);
  r = transition(r, "recording", 8000);
  r = sample(r, fix(9000, 0.001), defaults);
  r = sample(r, fix(40000, 0.002), defaults);
  r = transition(r, "finished", 42000);
  expect(elapsed(r, 50000)).toBe(42000);
  expect(r.moving).toBe(2000);
  expect(r.distance).toBeCloseTo(11.12);
  expect(transition(r, "recording", 50000)).toBe(r);
  expect(summary([r, r]).average).toBe(average(r.distance, r.moving));
});
test("filter drift, bad fixes and impossible jumps", () => {
  const r = sample(start(0), fix(1000), defaults);
  expect(sample(r, fix(2000, 0.00001, 0), defaults).distance).toBe(0);
  expect(sample(r, fix(2000, 1), defaults)).toBe(r);
  expect(sample(r, { ...fix(2000), accuracy: 200 }, defaults)).toBe(r);
  expect(valid(fix(0), defaults, 20000)).toBe(false);
});
test("auto pause and resume", () => {
  let r = sample(start(0), fix(1000, 0, 0), defaults);
  r = sample(r, fix(9000, 0, 0), defaults);
  expect(r.automatic).toBe(true);
  expect(r.state).toBe("paused");
  expect(sample(r, fix(10000, 0.0001), defaults).state).toBe("recording");
});
test("splits interpolate distance boundaries", () => {
  const a = sample(start(0), fix(1000), defaults).last!;
  expect(splits([a, { ...a, distance: 1500, moving: 300000 }], 1000)).toEqual([
    { distance: 1000, time: 200000 },
    { distance: 500, time: 100000 },
  ]);
});
test("transactional recovery and duplicate protection", async () => {
  const r = start(0);
  await record(r);
  const next = sample(r, fix(1000), defaults);
  await record(next, r);
  expect((await load()).rides[0]).toEqual(next);
  expect(await points(r.id)).toHaveLength(1);
  await expect(record(next, r)).rejects.toThrow();
  await expect(record(start(1000))).rejects.toThrow();
  await record(transition(next, "finished", 3000), next);
  const data = await exportData();
  await restore(data);
  expect((await load()).rides).toHaveLength(1);
  await expect(restore('{"version":1}')).rejects.toThrow();
  await remove(r);
  await restore(data);
  expect(await points(r.id)).toHaveLength(1);
});
