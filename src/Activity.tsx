import { useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChevronRight,
  Bike,
  Mountain,
  Timer,
  Route as Road,
  Gauge,
} from "lucide-react";
import {
  average,
  elapsed,
  periods,
  splits,
  summary,
  timer,
  units,
  type Point,
  type Ride,
  type Settings,
} from "./model";
import { Energy } from "./TrainingCards";
import type { Route } from "./model";
import { MapView } from "./Map";
import { gpx } from "./routes";
export const date = (t: number) =>
  new Date(t).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function Totals({
  rides,
  s,
  all = false,
}: {
  rides: Ride[];
  s: Settings;
  all?: boolean;
}) {
  const u = units(s.imperial);
  const a = summary(rides);
  const metrics = [
    [Road, "Distance", ((a.distance * u.factor) / 1000).toFixed(2), u.d],
    [Timer, "Moving time", timer(a.moving), ""],
    [Mountain, "Elevation", Math.round(a.gain * u.height), u.h],
    ...(all
      ? [[Gauge, "Avg speed", (a.average * u.factor).toFixed(1), u.s] as const]
      : []),
  ] as const;
  return (
    <div className="totals">
      {metrics.map(([Icon, label, value, unit]) => (
        <div key={String(label)}>
          <small>
            <Icon size={16} />
            {label}
          </small>
          <b>
            {value} <small>{unit}</small>
          </b>
        </div>
      ))}
    </div>
  );
}
export function Rows({
  rides,
  open,
  s,
}: {
  rides: Ride[];
  open: (r: Ride) => void;
  s: Settings;
}) {
  const u = units(s.imperial);
  return rides.length ? (
    <section>
      {rides.map((r) => (
        <button className="row" key={r.id} onClick={() => open(r)}>
          <span className="badge">
            <Bike />
          </span>
          <span>
            {r.name}
            <small>
              {date(r.start)} · {timer(r.moving)}
            </small>
          </span>
          <b>
            {((r.distance * u.factor) / 1000).toFixed(2)} {u.d}
          </b>
          <ChevronRight size={18} />
        </button>
      ))}
    </section>
  ) : (
    <section className="empty">
      <Bike />
      No rides yet<small>Finished rides will appear here.</small>
    </section>
  );
}
export function History({
  rides,
  s,
  open,
}: {
  rides: Ride[];
  s: Settings;
  open: (r: Ride) => void;
}) {
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<keyof ReturnType<typeof periods>>("All");
  const [day, setDay] = useState("");
  const filtered = rides.filter(
    (r) =>
      r.start >= periods()[period] &&
      r.name.toLowerCase().includes(search.toLowerCase()) &&
      (!day || new Date(r.start).toLocaleDateString("sv-SE") === day),
  );
  return (
    <>
      <h1>History</h1>
      <section>
        <div className="pills">
          {Object.keys(periods()).map((p) => (
            <button
              key={p}
              aria-pressed={period === p}
              onClick={() => setPeriod(p as typeof period)}
            >
              {p}
            </button>
          ))}
        </div>
        <Totals rides={filtered} s={s} all />
      </section>
      <div className="filters">
        <input
          type="search"
          placeholder="Search rides"
          aria-label="Search rides"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <input
          aria-label="Filter by date"
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </div>
      <Rows rides={filtered} s={s} open={open} />
    </>
  );
}
export function Detail({
  r,
  track,
  s,
  rename,
  erase,
  savePower,
  saveCircuit,
  circuit,
  viewCircuit,
}: {
  r: Ride;
  track: Point[];
  s: Settings;
  savePower: (watts?: number) => void;
  saveCircuit: () => void;
  circuit?: Route;
  viewCircuit: (route: Route) => void;
  rename: () => void;
  erase: () => void;
}) {
  const u = units(s.imperial);
  const data = track.map((p) => ({
    ...p,
    km: +((p.distance * u.factor) / 1000).toFixed(2),
    speed: p.speed == null ? undefined : +(p.speed * u.factor * 3.6).toFixed(1),
    alt: p.alt == null ? undefined : Math.round(p.alt * u.height),
  }));
  return (
    <>
      <h1>{r.name}</h1>
      <small>
        {date(r.start)} · {timer(elapsed(r, 0))} elapsed
      </small>
      {track.length > 0 && <MapView track={track} tiles={s.tiles} />}
      {r.workout && (
        <section className="bar">
          <b>
            {r.moving >= r.workout.minutes * 60000
              ? "Workout complete"
              : "Workout ended"}
          </b>
          <small>{r.workout.minutes} min target</small>
        </section>
      )}
      {r.progress?.time && (
        <section className="bar">
          <b>Circuit time</b>
          <strong>{timer(r.progress.time)}</strong>
        </section>
      )}
      <section>
        <Totals rides={[r]} s={s} all />
        <div className="bar">
          Maximum {(r.max * u.factor).toFixed(1)} {u.s}
          <span>
            Descent {Math.round(r.loss * u.height)} {u.h}
          </span>
        </div>
      </section>
      <Energy ride={r} save={savePower} />
      {circuit ? (
        <button className="primary" onClick={() => viewCircuit(circuit)}>
          View circuit times
        </button>
      ) : (
        r.distance >= 100 && (
          <button onClick={saveCircuit}>Save as circuit</button>
        )
      )}
      <div className="actions">
        <button onClick={rename}>Rename</button>
        <button disabled={!track.length} onClick={() => gpx(r.name, track)}>
          Export GPX
        </button>
        <button className="danger" onClick={erase}>
          Delete
        </button>
      </div>
      {Object.entries({
        speed: "Speed · " + u.s,
        alt: "Elevation · " + u.h,
        heart: "Heart rate · bpm",
        power: "Power · W",
        cadence: "Cadence · rpm",
      }).map(
        ([key, title]) =>
          data.some((p) => p[key as keyof Point] != null) && (
            <section key={key}>
              <h2>{title}</h2>
              <ResponsiveContainer width="100%" height={175}>
                <AreaChart data={data}>
                  <XAxis
                    dataKey="km"
                    type="number"
                    domain={["dataMin", "dataMax"]}
                    unit={u.d}
                    fontSize={11}
                  />
                  <YAxis width={42} domain={["auto", "auto"]} fontSize={11} />
                  <Tooltip contentStyle={{ color: "#111" }} />
                  <Area
                    dataKey={key}
                    stroke="#7866df"
                    fill="#987efb"
                    fillOpacity={0.18}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </section>
          ),
      )}
      {r.distance > 0 && (
        <section>
          <h2>Splits</h2>
          {splits(track, 1000 / u.factor).map((v, i) => (
            <div key={i} className="row">
              {((v.distance * u.factor) / 1000).toFixed(2)} {u.d}
              <span>{timer(v.time)}</span>
              {(average(v.distance, v.time) * u.factor).toFixed(1)} {u.s}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
