import { expect, test } from "vitest";
import {
  defaults,
  start,
  sample,
  transition,
  energy,
  distance,
  type Point,
} from "../src/model";
import {
  courseFor,
  circuitFrom,
  follow,
  attempts,
  direction,
  directions,
} from "../src/course";
import { awards, monthlyGoal, monthKey } from "../src/awards";
import { readinessScore, training } from "../src/training";
import { phase, suggestions } from "../src/workouts";
import { defaultPlan } from "../src/plan";
const now = Date.now();
const point = (lon: number, lat: number, i: number, distance = 0): Point => ({
  lon,
  lat,
  accuracy: 4,
  t: now + i * 3000,
  speed: 7,
  moving: i * 3000,
  distance,
  segment: 0,
});
const loop = [
  [0, 0],
  [0.0005, 0],
  [0.001, 0],
  [0.001, 0.0005],
  [0.001, 0.001],
  [0.0005, 0.001],
  [0, 0.001],
  [0, 0.0005],
  [0, 0],
].map(([x, y], i) => point(x, y, i, i * 55.6));
const ride = {
  ...transition(start(now), "finished", now + 24000),
  moving: 24000,
  distance: 445,
};
const circuit = circuitFrom(ride, loop)!;
test("circuit times require a start, ordered progress and a finish", () => {
  const course = courseFor(circuit);
  const outside = follow(course, loop[3]);
  expect(direction(course, outside).title).toBe("Go to the start");
  let state = follow(course, loop[0]);
  expect(direction(course, state).title).toBe("Left bend");
  expect(follow(course, loop[8], state).time).toBeUndefined();
  for (const p of loop.slice(1)) state = follow(course, p, state);
  expect(state.time).toBe(24000);
  expect(direction(course, state).title).toBe("Circuit complete");
  expect(
    attempts(circuit, [
      { ...ride, id: crypto.randomUUID(), progress: state, route: circuit.id },
    ]),
  ).toHaveLength(2);
});
test("reject disconnected tracks and off-route points", () => {
  expect(
    circuitFrom(ride, [loop[0], { ...loop[4], segment: 1 }]),
  ).toBeUndefined();
  const course = courseFor(circuit);
  const progress = follow(course, loop[0]);
  expect(
    direction(course, follow(course, point(-0.001, 0, 2), progress)).title,
  ).toBe("Off route");
  expect(distance(loop[0], loop[2])).toBeGreaterThan(100);
});
test("mechanical kJ integrates power but excludes pauses and gaps", () => {
  let r = sample(start(now - 1), loop[0], defaults, { power: 100 });
  r = sample(r, loop[1], defaults, { power: 200 });
  expect(energy(r)).toBeCloseTo(0.45);
  r = transition(r, "paused", now + 4000);
  r = transition(r, "recording", now + 5000);
  r = sample(r, loop[2], defaults, { power: 150 });
  expect(energy(r)).toBeCloseTo(0.45);
  expect(energy({ ...r, averageWatts: 100, moving: 3600000 })).toBe(360);
  expect(energy(start(now))).toBeUndefined();
});
test("weekly challenges count distinct days without enrolling", () => {
  const monday = +new Date(2026, 10, 2, 9);
  const first = { ...ride, start: monday };
  const second = {
    ...ride,
    start: monday + 86400000,
    workout: { name: "Easy spin" as const, minutes: 15 },
    moving: 900000,
  };
  const data = awards([first, first, second], {}, monday + 2 * 86400000);
  expect(data.weekly[0].earned).toBe(true);
  expect(data.weekly[2].progress).toBe(1);
  expect(data.milestones[0].earned).toBe(true);
  const next = awards([first, second], {}, monday + 7 * 86400000);
  expect(next.weekly[0].progress).toBe(0);
  expect(next.archive.some((item) => item.name === "Two days out")).toBe(true);
});
test("personal monthly target counts prior ride days, survives new rides and rolls over", () => {
  const date = new Date(2026, 11, 5, 12);
  const rides = [1, 3, 3, 10, 15, 18, 19].map((day) => ({
    ...ride,
    start: +new Date(2026, 10, day, 10),
  }));
  const goal = monthlyGoal(rides, date);
  expect(goal.target).toBe(6);
  expect(monthlyGoal([], date).target).toBe(4);
  const current = [1, 2, 3, 4, 5, 5].map((day) => ({
    ...ride,
    start: +new Date(2026, 11, day, 10),
  }));
  const saved = { [monthKey(date)]: goal };
  const result = awards(current, {}, +date, saved);
  expect(result.monthly.progress).toBe(5);
  expect(result.monthly.earned).toBe(false);
  const rollover = awards(
    [...current, { ...ride, start: +new Date(2026, 11, 29) }],
    {},
    +new Date(2027, 0, 2),
    saved,
  );
  expect(rollover.monthly.target).toBe(6);
  expect(rollover.monthly.progress).toBe(0);
  expect(rollover.archive.some((item) => item.name === "December 2026")).toBe(
    true,
  );
});
test("workout steps and readiness", () => {
  const d = training([], now);
  expect(readinessScore(d)).toBeUndefined();
  expect(readinessScore(d, "Tired")).toBe(2);
  expect(suggestions(d, defaultPlan, "Sore or unwell")).toEqual([]);
  const w = suggestions(d, defaultPlan, "Fresh")[0];
  expect(phase(w, 900000).title).toBe("Workout complete");
  expect(phase({ name: "Steady ride", minutes: 30 }, 300000).left).toBe(
    1200000,
  );
});
test("directions encode the destination and select cycling mode", () => {
  const urls = directions("Park & Hill");
  expect(urls.apple).toContain("Park%20%26%20Hill&mode=cycling");
  expect(urls.google).toContain("Park%20%26%20Hill&travelmode=bicycling");
});
