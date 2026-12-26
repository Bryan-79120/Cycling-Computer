import { openDB, type DBSchema } from "idb";
import { z } from "zod";
import { workoutNames } from "./workouts";
import { defaultPlan, goals } from "./plan";
import {
  defaults,
  fields,
  type Point,
  type Ride,
  type Route,
  type Settings,
} from "./model";
interface Database extends DBSchema {
  rides: { key: string; value: Ride };
  points: { key: [string, number]; value: Point };
  routes: { key: string; value: Route };
  settings: { key: string; value: Settings };
}
const db = openDB<Database>("pace", 1, {
  upgrade(d) {
    d.createObjectStore("rides");
    d.createObjectStore("points");
    d.createObjectStore("routes");
    d.createObjectStore("settings");
  },
});
export async function load() {
  const d = await db;
  const [rides, routes, settings] = await Promise.all([
    d.getAll("rides"),
    d.getAll("routes"),
    d.get("settings", "prefs"),
  ]);
  const prefs = { ...defaults, ...settings };
  // Only migrate the previous standard layout. Keep custom fields intact.
  const [first, second] = prefs.pages;
  if (
    first.fields.join(",") ===
      "Speed,Distance,Elapsed,Average,Ascent,Energy,Moving" &&
    second?.fields.join(",") ===
      "Speed,Moving,Maximum,Elevation,Descent,Gradient,Accuracy,Clock,Heart rate,Cadence,Power"
  ) {
    prefs.pages = [
      { ...first, fields: defaults.pages[0].fields },
      { ...second, fields: defaults.pages[1].fields },
      ...prefs.pages.slice(2),
    ];
  }
  return {
    rides: rides.sort((a, b) => b.start - a.start),
    routes,
    settings: prefs,
  };
}
export const saveSettings = async (s: Settings) =>
  (await db).put("settings", s, "prefs");
export const saveRoute = async (r: Route) => (await db).put("routes", r, r.id);
export const deleteRoute = async (id: string) =>
  (await db).delete("routes", id);
const range = (id: string) => IDBKeyRange.bound([id, 0], [id, Infinity]);
export const points = async (id: string) =>
  (await db).getAll("points", range(id));
export async function record(r: Ride, previous?: Ride, circuit?: Route) {
  const tx = (await db).transaction(["rides", "points", "routes"], "readwrite");
  const store = tx.objectStore("rides");
  const saved = await store.get(r.id);
  if (
    previous
      ? saved?.updated !== previous.updated ||
        saved.state !== previous.state ||
        saved.count !== previous.count ||
        saved.segment !== previous.segment
      : saved
  ) {
    throw Error(
      "Ride changed in another window. Reload to recover the latest data.",
    );
  }
  if (
    !previous &&
    (await store.getAll()).some((item) => item.state !== "finished")
  )
    throw Error("Another ride is active. Reload to recover it.");
  if (r.last && r.count !== previous?.count)
    await tx.objectStore("points").add(r.last, [r.id, r.count]);
  if (circuit) await tx.objectStore("routes").put(circuit, circuit.id);
  await store.put(r, r.id);
  await tx.done;
}
export async function remove(r: Ride) {
  const tx = (await db).transaction(["rides", "points"], "readwrite");
  await tx.objectStore("rides").delete(r.id);
  await tx.objectStore("points").delete(range(r.id));
  await tx.done;
}
const n = z.number().nonnegative();
const id = z.uuid();
const name = z.string().trim().min(1).max(100);
const loc = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
const point = loc.extend({
  t: n.max(8640000000000000),
  accuracy: n,
  speed: n.optional(),
  alt: z.number().optional(),
  distance: n,
  moving: n,
  segment: n.int(),
  heart: n.optional(),
  cadence: n.optional(),
  power: z.number().optional(),
  wheelSpeed: n.optional(),
});
const backup = z.object({
  version: z.literal(1),
  routes: z.array(
    z.object({
      id,
      name,
      line: z.array(loc).min(2),
      circuit: z
        .object({ time: n.positive(), date: n.max(8640000000000000) })
        .optional(),
    }),
  ),
  rides: z.array(
    z.object({
      id,
      name,
      start: n.max(8640000000000000),
      updated: n.max(8640000000000000),
      state: z.literal("finished"),
      distance: n,
      moving: n,
      max: n,
      gain: n,
      loss: n,
      segment: n.int(),
      count: n.int(),
      automatic: z.literal(false),
      route: id.optional(),
      progress: z
        .object({
          along: n,
          gap: n,
          start: n.optional(),
          startDistance: n.optional(),
          time: n.optional(),
        })
        .optional(),
      workout: z
        .object({ name: z.enum(workoutNames), minutes: n.int().min(1).max(60) })
        .optional(),
      recordCircuit: z.boolean().optional(),
      workKJ: n.optional(),
      measuredMs: n.optional(),
      averageWatts: n.max(2000).optional(),
      points: z.array(point),
    }),
  ),
  settings: z.object({
    monthlyGoals: z
      .record(
        z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
        z.object({ target: n.int().min(1).max(31), previous: n.int().max(31) }),
      )
      .default({}),
    challenges: z
      .object({
        days: n.optional(),
        routes: n.optional(),
        workouts: n.optional(),
      })
      .default({}),
    plan: z
      .object({
        goal: z.enum(goals),
        days: z
          .array(n.int().max(6))
          .max(7)
          .refine((a) => new Set(a).size === a.length),
        minutes: n.int().min(15).max(60),
        booked: z.number().int().min(-1).max(6),
        bookedWeek: n.int().max(8640000000000000),
        duration: n.int().min(15).max(240),
      })
      .default(defaultPlan),
    name: z.string().max(30),
    theme: z.enum(["system", "light", "dark"]),
    dashboard: z.enum(["system", "light", "dark"]),
    imperial: z.boolean(),
    wake: z.boolean(),
    auto: z.boolean(),
    threshold: n.max(20),
    delay: n.min(1).max(120),
    accuracy: n.min(5).max(100),
    high: z.boolean(),
    tiles: z.enum(["Street", "Contrast"]),
    wheel: n.min(500).max(4000),
    pages: z
      .array(
        z.object({
          fields: z.array(z.enum(fields)).min(1).max(fields.length),
          columns: n.int().min(1).max(3),
          size: n.min(0.8).max(1.3),
          map: z.boolean(),
        }),
      )
      .min(1)
      .max(4),
  }),
});
export async function exportData() {
  const { routes, rides, settings } = await load();
  return JSON.stringify({
    version: 1,
    settings,
    routes,
    rides: await Promise.all(
      rides
        .filter((r) => r.state === "finished")
        .map(async (r) => ({ ...r, points: await points(r.id) })),
    ),
  });
}
export async function restore(data: string) {
  const { settings, rides, routes } = backup.parse(JSON.parse(data));
  for (const r of rides) {
    if (
      r.updated < r.start ||
      r.count !== r.points.length ||
      r.moving > r.updated - r.start ||
      r.distance !== (r.points.at(-1)?.distance ?? 0) ||
      r.points.some(
        (p, i) =>
          p.t < r.start ||
          p.t > r.updated ||
          p.distance > r.distance ||
          p.moving > r.moving ||
          p.distance < (r.points[i - 1]?.distance ?? 0) ||
          p.t < (r.points[i - 1]?.t ?? 0),
      )
    )
      throw Error("Invalid ride data");
  }
  const tx = (await db).transaction(
    ["rides", "points", "routes", "settings"],
    "readwrite",
  );
  for (const route of routes)
    if (!(await tx.objectStore("routes").get(route.id)))
      await tx.objectStore("routes").add(route, route.id);
  for (const { points, ...r } of rides) {
    if (await tx.objectStore("rides").get(r.id)) continue;
    await tx.objectStore("rides").add(r, r.id);
    for (const [i, p] of points.entries())
      await tx.objectStore("points").add(p, [r.id, i + 1]);
  }
  const saved = await tx.objectStore("settings").get("prefs");
  settings.monthlyGoals = { ...saved?.monthlyGoals, ...settings.monthlyGoals };
  await tx.objectStore("settings").put(settings, "prefs");
  await tx.done;
}
