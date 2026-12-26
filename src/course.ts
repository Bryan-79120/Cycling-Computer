import {
  distance,
  type Location,
  type Point,
  type Ride,
  type Route,
} from "./model";

export type Progress = {
  along: number;
  gap: number;
  start?: number;
  startDistance?: number;
  time?: number;
};

export function circuitFrom(ride: Ride, points: Point[]): Route | undefined {
  const first = points[0],
    last = points.at(-1);
  if (
    !first ||
    !last ||
    ride.distance < 100 ||
    !ride.moving ||
    first.t >= last.t
  )
    return;
  const line: Location[] = [];
  for (const [i, p] of points.entries()) {
    const prev = points[i - 1];
    if (prev && p.segment !== prev.segment && distance(prev, p) > 40) return;
    if (!prev || p.distance > prev.distance || p === last)
      line.push({ lat: p.lat, lon: p.lon });
  }
  if (line.length < 2) return;
  return {
    id: ride.id,
    name: ride.name,
    line,
    circuit: { time: last.t - first.t, date: ride.start },
  };
}

const bearing = (a: Location, b: Location) =>
  (Math.atan2(
    (b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180),
    b.lat - a.lat,
  ) *
    180) /
  Math.PI;
export function courseFor(route: Route) {
  const line = route.line;
  const offsets = [0];
  for (let i = 1; i < line.length; i++)
    offsets.push(offsets[i - 1] + distance(line[i - 1], line[i]));
  const length = offsets.at(-1)!;
  const bends: { at: number; side: string }[] = [];
  let prev = 0;
  for (let i = 1; i < line.length - 1; i++) {
    if (offsets[i] - offsets[prev] < 18) continue;
    let next = i + 1;
    while (next < line.length - 1 && offsets[next] - offsets[i] < 18) next++;
    if (offsets[next] - offsets[i] < 10) break;
    const turn =
      ((bearing(line[i], line[next]) - bearing(line[prev], line[i]) + 540) %
        360) -
      180;
    if (Math.abs(turn) > 40 && offsets[i] - (bends.at(-1)?.at ?? -100) > 35)
      bends.push({
        at: offsets[i],
        side: turn < 0 ? "Left bend" : "Right bend",
      });
    prev = i;
  }
  return { route, length, offsets, bends };
}
export type Course = ReturnType<typeof courseFor>;

// Project onto nearby segments only, so a crossing cannot skip the rest of a loop.
export function follow(
  course: Course,
  p: Point,
  previous?: Progress,
): Progress {
  if (previous?.time != null) return previous;
  const { route, offsets, length } = course;
  const circuit = !!route.circuit;
  const tolerance = Math.max(20, Math.min(40, 2 * p.accuracy));
  const before = previous?.along ?? 0;
  const startGap = distance(route.line[0], p);
  if (circuit && previous?.start == null) {
    if (startGap > tolerance || p.accuracy > 25)
      return { along: 0, gap: startGap };
    return { along: 0, gap: startGap, start: p.t, startDistance: p.distance };
  }
  const lo = previous ? Math.max(0, before - 45) : 0;
  const hi = previous
    ? Math.min(
        length,
        before +
          Math.max(75, Math.min(160, p.speed != null ? p.speed * 5 : 75)),
      )
    : length;
  let best = Infinity,
    along = before;
  const scale = Math.cos((p.lat * Math.PI) / 180);
  for (let i = 1; i < offsets.length; i++) {
    if (offsets[i] < lo) continue;
    if (offsets[i - 1] > hi) break;
    const a = route.line[i - 1],
      b = route.line[i];
    const x = (a.lon - p.lon) * scale,
      y = a.lat - p.lat,
      dx = (b.lon - a.lon) * scale,
      dy = b.lat - a.lat;
    const fraction = Math.min(
      1,
      Math.max(0, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)),
    );
    const candidate = offsets[i - 1] + fraction * (offsets[i] - offsets[i - 1]);
    if (candidate > hi || candidate < lo) continue;
    const gap = distance(p, {
      lat: a.lat + fraction * dy,
      lon: a.lon + fraction * (b.lon - a.lon),
    });
    if (gap < best) {
      best = gap;
      along = candidate;
    }
  }
  if (!Number.isFinite(best)) best = distance(p, route.line.at(-1)!);
  const progress = {
    ...previous,
    along: best <= tolerance ? Math.max(before, along) : before,
    gap: best,
  };
  if (
    circuit &&
    previous?.start != null &&
    p.accuracy <= 25 &&
    length - progress.along <= tolerance &&
    distance(p, route.line.at(-1)!) <= tolerance &&
    p.distance - (previous.startDistance ?? 0) >= length * 0.85
  ) {
    progress.time = p.t - previous.start;
  }
  return progress;
}
export function direction(course: Course, progress: Progress) {
  const remaining = course.length - progress.along;
  if (progress.time != null) return { title: "Circuit complete", metres: 0 };
  if (course.route.circuit && progress.start == null)
    return { title: "Go to the start", metres: progress.gap };
  if (progress.gap > 40) return { title: "Off route", metres: progress.gap };
  if (remaining < 15) return { title: "Finish nearby", metres: remaining };
  const bend = course.bends.find((b) => b.at > progress.along + 5);
  return bend && bend.at - progress.along < 400
    ? { title: bend.side, metres: bend.at - progress.along }
    : { title: "Follow route", metres: remaining };
}
export function directions(destination: string) {
  const dest = encodeURIComponent(destination.trim());
  return {
    apple:
      "https://maps.apple.com/directions?destination=" + dest + "&mode=cycling",
    google:
      "https://www.google.com/maps/dir/?api=1&destination=" +
      dest +
      "&travelmode=bicycling",
  };
}
export function attempts(route: Route, rides: Ride[]) {
  if (!route.circuit) return [];
  return [
    { ...route.circuit, id: route.id },
    ...rides
      .filter((r) => r.route === route.id && r.progress?.time)
      .map((r) => ({ date: r.start, time: r.progress!.time!, id: r.id })),
  ].sort((a, b) => b.date - a.date);
}
