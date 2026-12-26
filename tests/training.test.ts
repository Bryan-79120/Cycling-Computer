import { test, expect } from "vitest";
import { start, transition } from "../src/model";
import { defaultPlan } from "../src/plan";
import { training, readiness, schedule, offsetDay } from "../src/training";

const now = +new Date(2026, 11, 27, 15);
function ride(daysAgo: number, minutes = 40) {
  const startTime = offsetDay(now, -daysAgo) - 3600000;
  return {
    ...transition(start(startTime), "finished", startTime + minutes * 60000),
    moving: minutes * 60000,
    distance: minutes * 300,
    gain: minutes * 2,
  };
}
test("rolling weeks exclude future, empty, unfinished and old rides", () => {
  const d = training(
    [
      ride(0),
      ride(6),
      ride(7),
      ride(27),
      ride(28),
      ride(-1),
      ride(2, 0),
      start(now),
    ],
    now,
  );
  expect(d.weeks.map((w) => w.count)).toEqual([1, 0, 1, 2]);
  expect(d.recent.distance).toBe(24000);
  expect(d.recent.gain).toBe(160);
  expect(d.activeWeeks).toBe(3);
  expect(new Date(d.monday).getDay()).toBe(1);
  expect(readiness(d, "Fresh").title).toBe("Recover today");
});
test("empty history has no fitness rating and only short starter suggestions", () => {
  const d = training([], now);
  expect(d.activeWeeks).toBe(0);
  expect(readiness(d).title).toBe("Check in");
  const week = schedule(d, defaultPlan);
  expect(week.minutes).toBe(30);
  expect(week.sessions.every((s) => s.minutes <= 15)).toBe(true);
  expect(schedule(d, { ...defaultPlan, days: [] }).minutes).toBe(0);
});
test("check-in and a jump in moving time reduce the plan", () => {
  const d = training(
    [ride(1, 80), ride(9, 40), ride(17, 40), ride(24, 40)],
    now,
  );
  expect(d.highLoad).toBe(true);
  expect(readiness(d, "Fresh").title).toBe("Keep it easy");
  expect(readiness(d, "Tired").title).toBe("Take a rest day");
  expect(schedule(d, defaultPlan, "Sore or unwell").minutes).toBe(0);
  expect(schedule(d, defaultPlan).minutes).toBeLessThan(50);
});
test("planned ride takes priority, with rest on either side and no repeat next week", () => {
  const data = training(
    [1, 8, 15, 22].map((i) => ride(i, 90)),
    now,
  );
  const plan = {
    ...defaultPlan,
    days: [0, 1, 2, 3, 4, 5, 6],
    booked: 3,
    bookedWeek: data.monday,
    duration: 45,
  };
  const week = schedule(data, plan);
  expect(week.sessions[3].title).toBe("Planned ride");
  expect(week.sessions[2].minutes + week.sessions[4].minutes).toBe(0);
  expect(week.minutes).toBeLessThanOrEqual(90);
  expect(
    schedule(training([], offsetDay(now, 7)), plan).sessions.some(
      (s) => s.title === "Planned ride",
    ),
  ).toBe(false);
});
test("endurance goal redistributes time within available days and caps", () => {
  const data = training(
    [1, 8, 15, 22].map((i) => ride(i, 60)),
    now,
  );
  const planned = schedule(data, {
    ...defaultPlan,
    goal: "Ride farther",
    days: [1, 5],
  });
  expect(planned.sessions[5].title).toBe("Endurance ride");
  expect(planned.sessions[5].minutes).toBeGreaterThan(
    planned.sessions[1].minutes,
  );
  expect(planned.minutes).toBeLessThanOrEqual(60);
  expect(schedule(data, defaultPlan, "Tired").minutes).toBeLessThan(
    schedule(data, defaultPlan).minutes,
  );
});
