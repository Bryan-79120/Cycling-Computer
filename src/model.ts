import type { Progress } from "./course";
import type { Workout } from "./workouts";
import type { Entries } from "./awards";
import { defaultPlan } from "./plan";
export const fields = [
  "Speed",
  "Distance",
  "Elapsed",
  "Moving",
  "Average",
  "Maximum",
  "Elevation",
  "Ascent",
  "Descent",
  "Gradient",
  "Accuracy",
  "Clock",
  "Heart rate",
  "Cadence",
  "Power",
  "Energy",
] as const;
export type Field = (typeof fields)[number];
export type Layout = {
  fields: Field[];
  columns: number;
  size: number;
  map: boolean;
};
export const defaults = {
  plan: defaultPlan,
  challenges: {} as Entries,
  name: "",
  theme: "dark",
  dashboard: "dark",
  imperial: false,
  wake: true,
  auto: true,
  threshold: 2,
  delay: 8,
  accuracy: 35,
  high: true,
  tiles: "Street",
  wheel: 2105,
  pages: [
    {
      fields: [
        "Speed",
        "Distance",
        "Elapsed",
        "Average",
        "Ascent",
        "Energy",
        "Moving",
      ],
      columns: 2,
      size: 1,
      map: true,
    },
    {
      fields: [
        "Speed",
        "Moving",
        "Maximum",
        "Elevation",
        "Descent",
        "Gradient",
        "Accuracy",
        "Clock",
        "Heart rate",
        "Cadence",
        "Power",
      ],
      columns: 2,
      size: 1,
      map: false,
    },
  ] as Layout[],
};
export type Settings = typeof defaults;
export type Location = { lat: number; lon: number };
export type Fix = Location & {
  t: number;
  accuracy: number;
  alt?: number;
  speed?: number;
};
export type Sensor = {
  heart?: number;
  cadence?: number;
  power?: number;
  wheelSpeed?: number;
};
export type Point = Fix &
  Sensor & { distance: number; moving: number; segment: number };
export type Route = {
  id: string;
  name: string;
  line: Location[];
  circuit?: { time: number; date: number };
};
export type Ride = {
  id: string;
  name: string;
  start: number;
  updated: number;
  state: "recording" | "paused" | "finished";
  automatic: boolean;
  distance: number;
  moving: number;
  max: number;
  gain: number;
  loss: number;
  segment: number;
  count: number;
  route?: string;
  progress?: Progress;
  recordCircuit?: boolean;
  workout?: Workout;
  workKJ?: number;
  measuredMs?: number;
  averageWatts?: number;
  anchor?: Fix;
  alt?: number;
  grade?: number;
  slowSince?: number;
  last?: Point;
};
export function energy(r: Ride) {
  return r.averageWatts != null
    ? (r.averageWatts * r.moving) / 1000000
    : r.workKJ;
}
export function start(t: number, route?: string): Ride {
  return {
    id: crypto.randomUUID(),
    name: "Bike ride",
    start: t,
    updated: t,
    state: "recording",
    automatic: false,
    distance: 0,
    moving: 0,
    max: 0,
    gain: 0,
    loss: 0,
    segment: 0,
    count: 0,
    route,
  };
}
export function transition(
  r: Ride,
  state: Ride["state"],
  t: number,
  automatic = false,
): Ride {
  if (r.state === "finished" || r.state === state) return r;
  return {
    ...r,
    state,
    updated: t,
    automatic,
    anchor: undefined,
    alt: undefined,
    grade: undefined,
    slowSince: undefined,
    segment: r.segment + 1,
  };
}
export const elapsed = (r: Ride, t: number) =>
  Math.max(0, (r.state === "finished" ? r.updated : t) - r.start);
export const average = (d: number, ms: number) => (ms ? (3600 * d) / ms : 0);
export const timer = (ms: number) =>
  [
    Math.floor(ms / 3600000),
    Math.floor(ms / 60000) % 60,
    Math.floor(ms / 1000) % 60,
  ]
    .map((i) => String(i).padStart(2, "0"))
    .join(":");
export const units = (imperial: boolean) => ({
  factor: imperial ? 1 / 1.609344 : 1,
  height: imperial ? 3.28084 : 1,
  d: imperial ? "mi" : "km",
  s: imperial ? "mph" : "km/h",
  h: imperial ? "ft" : "m",
});
export function summary(rides: Ride[]) {
  const totals = rides.reduce(
    (a, r) => ({
      distance: a.distance + r.distance,
      gain: a.gain + r.gain,
      moving: a.moving + r.moving,
    }),
    { distance: 0, gain: 0, moving: 0 },
  );
  return { ...totals, average: average(totals.distance, totals.moving) };
}
export function periods(now = new Date()) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const week = new Date(day);
  week.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return {
    Today: +day,
    Week: +week,
    Month: +new Date(day.getFullYear(), day.getMonth()),
    Year: +new Date(day.getFullYear(), 0),
    All: 0,
  };
}
export function distance(a: Location, b: Location) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function valid(f: Fix, s: Settings, now: number) {
  return (
    f.accuracy <= s.accuracy &&
    f.accuracy >= 0 &&
    now - f.t <= 15000 &&
    f.t <= now + 1000 &&
    Math.abs(f.lat) <= 90 &&
    Math.abs(f.lon) <= 180
  );
}
export function sample(
  r: Ride,
  f: Fix,
  s: Settings,
  sensor: Sensor = {},
): Ride {
  if (
    r.state === "finished" ||
    (r.state === "paused" && !r.automatic) ||
    f.t < r.updated ||
    (f.t === r.updated && r.anchor != null) ||
    !valid(f, s, f.t)
  )
    return r;
  let next = { ...r };
  if (f.t - r.updated > 15000)
    next = {
      ...next,
      segment: r.segment + 1,
      anchor: undefined,
      alt: undefined,
      grade: undefined,
      slowSince: undefined,
    };
  const anchor =
    next.anchor && f.t - next.anchor.t <= 15000 ? next.anchor : undefined;
  const delta = anchor ? distance(anchor, f) : 0;
  const dt = anchor ? f.t - anchor.t : 0;
  if (dt && delta / dt > 0.04) return r;
  const moved =
    anchor && delta > Math.max(2, (f.accuracy + anchor.accuracy) * 0.35);
  const speed =
    sensor.wheelSpeed ?? f.speed ?? (moved ? (1000 * delta) / dt : undefined);
  const slow = (speed ?? 0) * 3.6 < s.threshold;
  if (next.automatic) {
    if (slow) return { ...next, anchor: anchor ?? f, updated: f.t };
    next = transition(next, "recording", f.t);
  }
  const stationarySince = next.slowSince;
  if (slow) {
    next.slowSince ??= f.t;
    if (s.auto && f.t - next.slowSince >= s.delay * 1000)
      return transition(next, "paused", f.t, true);
  } else next.slowSince = undefined;
  const advancing = moved && (speed ?? 0) > 0.4;
  if (advancing) {
    next.distance += delta;
    next.moving += stationarySince ? Math.min(dt, f.t - stationarySince) : dt;
    if (f.alt != null && next.alt != null && Math.abs(f.alt - next.alt) >= 3) {
      const change = f.alt - next.alt;
      next.gain += Math.max(0, change);
      next.loss += Math.max(0, -change);
      next.alt = f.alt;
    }
    next.grade =
      f.alt != null && anchor.alt != null && delta >= 10
        ? (100 * (f.alt - anchor.alt)) / delta
        : undefined;
  }
  if (!anchor || advancing) {
    next.anchor = f;
    next.alt ??= f.alt;
  }
  next.max = Math.max(next.max, (speed ?? 0) * 3.6);
  next.updated = f.t;
  next.count++;
  next.last = {
    ...f,
    ...sensor,
    speed,
    distance: next.distance,
    moving: next.moving,
    segment: next.segment,
  };
  const prev = r.last;
  if (
    prev?.power != null &&
    sensor.power != null &&
    prev.segment === next.segment &&
    f.t - prev.t <= 10000 &&
    f.t > prev.t
  ) {
    const watts = (Math.max(0, prev.power) + Math.max(0, sensor.power)) / 2;
    next.workKJ = (r.workKJ ?? 0) + (watts * (f.t - prev.t)) / 1000000;
    next.measuredMs = (r.measuredMs ?? 0) + f.t - prev.t;
  }
  return next;
}
export function splits(points: Point[], length: number) {
  const result: { distance: number; time: number }[] = [];
  let lastTime = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    while ((result.length + 1) * length <= b.distance) {
      const end = (result.length + 1) * length;
      const t =
        a.moving +
        ((b.moving - a.moving) * (end - a.distance)) /
          (b.distance - a.distance);
      result.push({ distance: length, time: t - lastTime });
      lastTime = t;
    }
  }
  const last = points.at(-1);
  if (last && last.distance > result.length * length)
    result.push({
      distance: last.distance - result.length * length,
      time: last.moving - lastTime,
    });
  return result;
}
