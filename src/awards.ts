import { periods, type Ride } from "./model";
import { offsetDay } from "./training";

export const challenges = [
  {
    id: "days",
    name: "Two days out",
    description: "Ride on two different days",
    target: 2,
  },
  {
    id: "routes",
    name: "Explorer",
    description: "Ride two saved routes",
    target: 2,
  },
  {
    id: "workouts",
    name: "In the groove",
    description: "Complete two suggested workouts",
    target: 2,
  },
] as const;
export type ChallengeId = (typeof challenges)[number]["id"];
// Older backups contain the start of an optional seven-day challenge.
export type Entries = Partial<Record<ChallengeId, number>>;
export type MonthlyGoals = Record<string, { target: number; previous: number }>;
export const monthKey = (date: Date) =>
  date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
const monthName = (date: Date) =>
  date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const cycleDay = (r: Ride) => new Date(r.start).toDateString();
const isRide = (r: Ride) =>
  r.state === "finished" && r.moving > 0 && r.distance > 0;
const completed = (r: Ride) =>
  r.workout && r.moving >= r.workout.minutes * 60000;
const rideDays = (rides: Ride[]) => new Set(rides.map(cycleDay)).size;

export function monthlyGoal(rides: Ride[], date: Date) {
  const start = +new Date(date.getFullYear(), date.getMonth(), 1);
  const prior = +new Date(date.getFullYear(), date.getMonth() - 1, 1);
  const previous = rideDays(
    rides.filter((r) => isRide(r) && r.start >= prior && r.start < start),
  );
  const limit = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  // Match the rider's last month. New riders start with one day per week,
  // scaled to the remaining days if they open Pace partway through a month.
  const target = previous
    ? Math.min(previous, limit)
    : Math.ceil((limit - date.getDate() + 1) / 7);
  return { target, previous };
}
function weeklyAwards(rides: Ride[], start: number) {
  const values = {
    days: rideDays(rides),
    routes: new Set(
      rides
        .filter((r) => r.route && r.progress?.along && r.progress.gap <= 40)
        .map((r) => r.route),
    ).size,
    workouts: rides.filter(completed).length,
  };
  return challenges.map((c, i) => ({
    ...c,
    art: i + 6,
    progress: Math.min(values[c.id], c.target),
    earned: values[c.id] >= c.target,
    start,
  }));
}
export function awards(
  rides: Ride[],
  entries: Entries,
  now: number,
  goals: MonthlyGoals = {},
) {
  const active = rides.filter((r) => isRide(r) && r.start <= now);
  const date = new Date(now);
  const { Week, Month } = periods(date);
  const milestones = [
    {
      name: "First ride",
      description: "Record a ride",
      earned: active.length >= 1,
    },
    {
      name: "High five",
      description: "Save five rides",
      earned: active.length >= 5,
    },
    {
      name: "Ten kilometres",
      description: "Cover 10 km in total",
      earned: active.reduce((sum, r) => sum + r.distance, 0) >= 10000,
    },
    {
      name: "Hill climber",
      description: "Gain 100 m in total",
      earned: active.reduce((sum, r) => sum + r.gain, 0) >= 100,
    },
    {
      name: "Full circle",
      description: "Finish a timed circuit",
      earned: active.some((r) => !!r.progress?.time),
    },
    {
      name: "First workout",
      description: "Finish a suggested ride",
      earned: active.some(completed),
    },
  ].map((m, art) => ({ ...m, art }));
  const weeks = new Map<number, Ride[]>();
  const months = new Map<number, Ride[]>();
  for (const ride of active) {
    const { Week, Month } = periods(new Date(ride.start));
    if (!weeks.has(Week)) weeks.set(Week, []);
    weeks.get(Week)!.push(ride);
    if (!months.has(Month)) months.set(Month, []);
    months.get(Month)!.push(ride);
  }
  const weekly = weeklyAwards(weeks.get(Week) ?? [], Week);
  const monthAward = (start: number) => {
    const d = new Date(start);
    const goal =
      goals[monthKey(d)] ?? monthlyGoal(active, start === Month ? date : d);
    const progress = rideDays(months.get(start) ?? []);
    return {
      name: monthName(d),
      description:
        "Ride on " + goal.target + " " + (goal.target === 1 ? "day" : "days"),
      art: 9 + (d.getMonth() % 3),
      earned: progress >= goal.target,
      progress,
      start,
      ...goal,
    };
  };
  const monthly = monthAward(Month);
  const archive = [
    ...Array.from(months.keys())
      .filter((m) => m < Month && goals[monthKey(new Date(m))])
      .map(monthAward),
    ...Array.from(weeks)
      .filter(([w]) => w < Week)
      .flatMap(([w, list]) => weeklyAwards(list, w)),
  ].filter((a) => a.earned);
  // Keep an old rolling-window win if the same badge wasn't earned in the calendar week.
  for (const c of challenges) {
    const start = entries[c.id];
    if (start == null || start > now) continue;
    const end = offsetDay(start, 7);
    const legacy = weeklyAwards(
      active.filter((r) => r.start >= start && r.start < end),
      start,
    ).find((a) => a.id === c.id);
    const week = periods(new Date(start)).Week;
    if (
      legacy?.earned &&
      ![...archive, ...weekly].some(
        (a) => a.art === legacy.art && a.start === week && a.earned,
      )
    )
      archive.push(legacy);
  }
  archive.sort((a, b) => b.start - a.start);
  return {
    weekly,
    monthly,
    milestones,
    archive,
    count:
      archive.length +
      [...weekly, ...milestones, monthly].filter((a) => a.earned).length,
  };
}
