import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Activity,
  Bike,
  History as Archive,
  Settings as Gear,
  ChevronRight,
  ChevronLeft,
  Play,
  Pause,
  Square,
  Route as Road,
  Plus,
  MapPinned,
  LocateFixed,
  Trophy,
  Repeat,
  Navigation as Compass,
  Zap,
} from "lucide-react";
import {
  defaults,
  periods,
  summary,
  units,
  start,
  timer,
  elapsed,
  energy,
  average,
  type Ride,
  type Point,
  type Route,
  type Settings,
} from "./model";
import { useSession } from "./session";
import * as db from "./storage";
import { connect, type Device } from "./sensors";
import { download, gpx, length, parseGPX } from "./routes";
import { MapView } from "./Map";
import { Totals, Rows, History, Detail } from "./Activity";
import { Preferences } from "./Settings";
import { Coach, CoachCard } from "./Coach";
import { training } from "./training";
import type { Feeling } from "./plan";
import { Awards, Workouts, WorkoutPreview } from "./TrainingCards";
import { CircuitTimes, Guide, Navigation } from "./Navigation";
import { Dial } from "./Dial";
import { awards, monthKey, monthlyGoal } from "./awards";
import { phase, suggestions, type Workout } from "./workouts";
import { circuitFrom } from "./course";
import "./style.css";

const tabs = {
  Home: House,
  Ride: Bike,
  Coach: Activity,
  History: Archive,
  Settings: Gear,
};
type Tab = keyof typeof tabs;
function App() {
  const [check, setCheck] = useState<{ day: number; feeling: Feeling }>();
  const [savingPlan, setSavingPlan] = useState(false);
  const planVersion = useRef(0);
  const [tab, setTab] = useState<Tab>("Home");
  const [s, setSettings] = useState(defaults);
  const [rides, setRides] = useState<Ride[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [detail, setDetail] = useState<Ride>();
  const [selected, select] = useState<Route>();
  const [library, showLibrary] = useState(false);
  const [medals, showMedals] = useState(false);
  const [workout, setWorkout] = useState<Workout>();
  const [navigation, showNavigation] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, notify] = useState("");
  const [page, setPage] = useState(0);
  const [connected, setConnected] = useState<Device[]>([]);
  const devices = useRef(new Map<Device, () => void>());
  const track = useRef<Point[]>([]);
  const u = units(s.imperial);
  const fail = (e: unknown) =>
    notify(e instanceof Error ? e.message : "Unable to access local storage");
  const session = useSession(
    s,
    track,
    selected,
    (r, circuit) => {
      if (circuit) setRoutes((prev) => [circuit, ...prev]);
      else if (r.recordCircuit)
        notify(
          "Ride saved. A circuit needs at least 100 m of connected GPS track.",
        );
      setWorkout(undefined);
      showNavigation(false);
      setRides((prev) => [r, ...prev.filter((x) => x.id !== r.id)]);
      setTab("History");
      setDetail(r);
      select(undefined);
      showLibrary(false);
      setRecovery(false);
      window.scrollTo(0, 0);
    },
    fail,
  );
  const { ride: r, fix, now, status } = session;
  const [showMap, setShowMap] = useState(false);
  async function refresh() {
    const data = await db.load();
    setSettings(data.settings);
    setRoutes(data.routes);
    setRides(data.rides.filter((v) => v.state === "finished"));
    const active = data.rides.find((v) => v.state !== "finished");
    if (active) {
      track.current = await db.points(active.id);
      const route = data.routes.find((x) => x.id === active.route);
      select(route);
      setRecovery(true);
      session.recover(active, route);
    }
    setReady(true);
  }
  useEffect(() => {
    refresh().catch(fail);
  }, []);

  function reset(t: Tab) {
    setTab(t);
    setDetail(undefined);
    select(undefined);
    showLibrary(false);
    showMedals(false);
    setWorkout(undefined);
    showNavigation(false);
    window.scrollTo(0, 0);
  }
  async function open(v: Ride) {
    track.current = await db.points(v.id);
    setDetail(v);
    window.scrollTo(0, 0);
  }
  function begin(recordCircuit = false) {
    if (!ready || session.current.current) return;
    if (
      !navigator.geolocation ||
      status === "GPS denied" ||
      status === "GPS unavailable"
    ) {
      notify("Enable location access for Pace in browser settings and retry.");
      return;
    }
    track.current = [];
    setPage(0);
    setShowMap(false);
    const ride = start(Date.now(), selected?.id);
    if (recordCircuit) {
      const name = prompt("Name your circuit", "My circuit")
        ?.trim()
        .slice(0, 100);
      if (!name) return;
      ride.name = name;
      ride.recordCircuit = true;
    }
    if (selected?.circuit) ride.name = selected.name;
    if (workout) {
      ride.workout = workout;
      ride.name = workout.name;
    }
    session.begin(ride);
    window.scrollTo(0, 0);
  }
  function update(change: Partial<Settings>) {
    const next = { ...s, ...change };
    setSettings(next);
    const version = change.plan ? ++planVersion.current : 0;
    if (version) setSavingPlan(true);
    db.saveSettings(next)
      .then(() => {
        if (version === planVersion.current) setSavingPlan(false);
      })
      .catch(fail);
    if ("high" in change || "accuracy" in change) session.stopGPS();
  }
  async function pair(k: Device) {
    if (devices.current.has(k)) {
      devices.current.get(k)!();
      return;
    }
    const clear = () => {
      devices.current.delete(k);
      setConnected([...devices.current.keys()]);
      const data = session.sensor.current;
      if (k === "Heart rate") delete data.heart;
      if (k === "Power") delete data.power;
      if (k === "Speed / cadence") {
        delete data.wheelSpeed;
        delete data.cadence;
      }
    };
    const disconnect = await connect(k, s.wheel, session.updateSensor, clear);
    devices.current.set(k, disconnect);
    setConnected([...devices.current.keys()]);
  }
  async function importRoute(file: File) {
    const route = parseGPX(await file.text(), file.name);
    await db.saveRoute(route);
    setRoutes((prev) => [...prev, route]);
    select(route);
  }
  async function discard() {
    if (!r || !confirm("Discard this ride and all recorded points?")) return;
    session.stopGPS();
    session.blocked.current = true;
    await session.queue.current;
    await db.remove(r);
    location.reload();
  }
  const date = new Date(now);
  const week = periods(date);
  const data = useMemo(() => training(rides, now), [rides, week.Today]);
  const feeling = check?.day === data.today ? check.feeling : undefined;
  const plan =
    s.plan.bookedWeek === data.monday ? s.plan : { ...s.plan, booked: -1 };
  const weekly = rides.filter((v) => v.start >= week.Week);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(week.Week);
    day.setDate(day.getDate() + i);
    return summary(
      weekly.filter(
        (v) => new Date(v.start).toDateString() === day.toDateString(),
      ),
    ).distance;
  });
  const totals = summary(weekly);
  const month = monthKey(date);
  useEffect(() => {
    if (!ready || s.monthlyGoals[month]) return;
    update({
      monthlyGoals: { ...s.monthlyGoals, [month]: monthlyGoal(rides, date) },
    });
  }, [ready, month, s.monthlyGoals]);
  const badges = useMemo(
    () => awards(rides, s.challenges, now, s.monthlyGoals),
    [rides, s.challenges, week.Today, s.monthlyGoals],
  );
  const todayRides = rides.filter((v) => v.start >= week.Today);
  const energyData = todayRides
    .map(energy)
    .filter((n): n is number => n != null);
  const todayEnergy = energyData.length
    ? Math.round(energyData.reduce((a, b) => a + b, 0))
    : undefined;
  const awardsButton = (
    <button
      className="row route"
      onClick={() => {
        showMedals(true);
        window.scrollTo(0, 0);
      }}
    >
      <span className="badge tone2">
        <Trophy />
      </span>
      <span>
        Badges & challenges
        <small>
          {badges.monthly.earned
            ? "Monthly badge earned"
            : badges.monthly.progress +
              " / " +
              badges.monthly.target +
              " ride days this month"}
        </small>
      </span>
      <ChevronRight />
    </button>
  );
  const recordButton = (
    <button className="row route" onClick={() => begin(true)} disabled={!ready}>
      <span className="badge tone1">
        <Repeat />
      </span>
      <span>
        Record circuit<small>Save this course and compare times</small>
      </span>
      <ChevronRight />
    </button>
  );
  const gps = (
    <button
      disabled={!!r && !!fix}
      className={"gps " + (fix ? "good" : "")}
      onClick={() => {
        if (fix) {
          session.stopGPS();
          return;
        }
        session.gps();
        if (status === "GPS denied")
          notify("Allow location access in your browser settings.");
      }}
    >
      <LocateFixed size={16} />
      {status}
    </button>
  );
  const startButton = (
    <button disabled={!ready} className="primary" onClick={() => begin()}>
      <Play size={19} fill="currentColor" />
      Start ride
    </button>
  );
  const routeButton = (
    <button
      className="row route"
      onClick={() => {
        showLibrary(true);
        window.scrollTo(0, 0);
      }}
    >
      <span className="badge">
        <Road />
      </span>
      <span>
        Saved routes
        <small>
          {routes.length ? routes.length + " saved" : "Import a GPX route"}
        </small>
      </span>
      <ChevronRight />
    </button>
  );
  const home = (
    <>
      <div className="greeting">
        <h1>
          Good{" "}
          {date.getHours() < 12
            ? "morning"
            : date.getHours() < 18
              ? "afternoon"
              : "evening"}
          {s.name ? ", " + s.name : ""}
        </h1>
        <small>
          {date.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </small>
      </div>
      <section className="hero">
        <h2>Ready to ride?</h2>
        {startButton}
      </section>
      <div className="home-pair">
        <CoachCard data={data} feeling={feeling} open={() => reset("Coach")} />
        {awardsButton}
      </div>
      <Workouts
        list={suggestions(data, plan, feeling)}
        choose={(w) => {
          setWorkout(w);
          window.scrollTo(0, 0);
        }}
      />
      <section className="weekly">
        <div className="bar">
          <h2>This week</h2>
          <small>
            {weekly.length} {weekly.length === 1 ? "ride" : "rides"}
          </small>
        </div>
        <div className="week">
          <div>
            <strong>
              {((totals.distance * u.factor) / 1000).toFixed(1)}{" "}
              <small>{u.d}</small>
            </strong>
            <small>{timer(totals.moving)} moving</small>
          </div>
          <div className="chart">
            {days.map((d, i) => (
              <div
                key={i}
                aria-label={
                  [
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                    "Sunday",
                  ][i] +
                  " " +
                  ((d * u.factor) / 1000).toFixed(1) +
                  " " +
                  u.d
                }
              >
                <div className="column">
                  <i
                    style={{
                      height:
                        Math.max(4, (d / Math.max(1, ...days)) * 100) + "%",
                      background: d ? "var(--accent)" : undefined,
                    }}
                  />
                </div>
                <small className={i === (date.getDay() + 6) % 7 ? "today" : ""}>
                  {"MTWTFSS"[i]}
                </small>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section>
        <div className="bar">
          <h2>Today</h2>
          <small>
            <Zap size={16} />
            {todayEnergy ?? "—"} kJ
          </small>
        </div>
        <Totals s={s} rides={todayRides} />
      </section>
      {routeButton}
      <div className="bar">
        <h2>Recent activities</h2>
        <button className="link" onClick={() => reset("History")}>
          See all <ChevronRight size={16} />
        </button>
      </div>
      <Rows rides={rides.slice(0, 3)} s={s} open={(v) => open(v).catch(fail)} />
      <section>
        <h2>All time · {rides.length} rides</h2>
        <Totals rides={rides} s={s} all />
      </section>
    </>
  );
  const routeList = (
    <>
      <h1>Saved routes</h1>
      {recordButton}
      <label className="button primary">
        <Plus />
        Import GPX
        <input
          type="file"
          hidden
          accept=".gpx,application/gpx+xml"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importRoute(f).catch(fail);
            e.target.value = "";
          }}
        />
      </label>
      {routes.length ? (
        <section>
          {routes.map((v) => (
            <button key={v.id} className="row" onClick={() => select(v)}>
              {v.circuit ? <Repeat /> : <Road />}
              <span>
                {v.name}
                {v.circuit && (
                  <small>Circuit · {timer(v.circuit.time)} original</small>
                )}
              </span>
              {((length(v.line) * u.factor) / 1000).toFixed(1)} {u.d}
              <ChevronRight />
            </button>
          ))}
        </section>
      ) : (
        <section className="empty">
          <MapPinned />
          Import a GPX file to follow a route.
        </section>
      )}
    </>
  );
  const routeView = selected && (
    <>
      <h1>{selected.name}</h1>
      <small>
        {((length(selected.line) * u.factor) / 1000).toFixed(2)} {u.d}
      </small>
      <MapView line={selected.line} tiles={s.tiles} />
      {selected.circuit ? (
        <button className="primary" onClick={() => begin()}>
          <Repeat />
          Ride circuit
        </button>
      ) : (
        startButton
      )}
      <CircuitTimes route={selected} rides={rides} />
      <Navigation
        destination={selected.line[0].lat + ", " + selected.line[0].lon}
      />
      <div className="actions">
        <button onClick={() => gpx(selected.name, selected.line)}>
          Export GPX
        </button>
        <button
          className="danger"
          onClick={async () => {
            if (confirm("Delete this saved route?")) {
              await db.deleteRoute(selected.id).catch(fail);
              refresh().catch(fail);
              select(undefined);
            }
          }}
        >
          Delete
        </button>
      </div>
    </>
  );
  const rideView = (
    <>
      <h1>Ride</h1>
      <MapView fix={fix} tiles={s.tiles} />
      <section>
        <div className="bar">
          <h2>Free ride</h2>
          {fix && <small>±{Math.round(fix.accuracy)} m</small>}
        </div>
        <p>
          Keep the screen unlocked and Pace visible. Recording pauses when you
          leave the app.
        </p>
        {startButton}
      </section>
      {routeButton}
      {recordButton}
      <Navigation />
    </>
  );
  function dashboard(r: Ride) {
    const layout = s.pages[page];
    const focused =
      layout.fields[0] === "Speed" &&
      layout.fields.length <= 5 &&
      layout.columns === 2 &&
      page === 0;
    const stage = r.workout && phase(r.workout, r.moving);
    const live = r.state === "recording" && fix;
    const speed = live ? (session.live.wheelSpeed ?? r.last?.speed) : undefined;
    const fmt = (v: number | undefined, factor = 1, digits = 0) =>
      v == null ? "—" : (v * factor).toFixed(digits);
    const data = {
      Speed: [fmt(speed, u.factor * 3.6, 1), u.s],
      Distance: [fmt(r.distance, u.factor / 1000, 2), u.d],
      Elapsed: [timer(elapsed(r, now)), ""],
      Moving: [timer(r.moving), ""],
      Average: [fmt(average(r.distance, r.moving), u.factor, 1), u.s],
      Maximum: [fmt(r.max, u.factor, 1), u.s],
      Elevation: [fmt(fix?.alt, u.height), u.h],
      Ascent: [fmt(r.gain, u.height), u.h],
      Descent: [fmt(r.loss, u.height), u.h],
      Gradient: [fmt(live ? r.grade : undefined, 1, 1), "%"],
      Accuracy: [fmt(fix?.accuracy, u.height), u.h],
      Clock: [
        date.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        "",
      ],
      "Heart rate": [fmt(session.live.heart), "bpm"],
      Cadence: [fmt(session.live.cadence), "rpm"],
      Power: [fmt(session.live.power), "W"],
      Energy: [fmt(energy(r)), "kJ"],
    };
    const guide = session.course;
    const guidance = guide && (
      <Guide course={guide} ride={r} imperial={s.imperial} />
    );
    const paused = r.state === "paused";
    return (
      <main
        className={"dashboard" + (focused ? " focused" : "")}
        data-theme={s.dashboard}
      >
        <div className="bar ride-status">
          <b>
            {paused
              ? r.automatic
                ? "Auto-paused"
                : "Paused"
              : r.state === "finished"
                ? "Saving…"
                : "Recording"}
          </b>
          {gps}
          <small>{data.Clock[0]}</small>
        </div>
        {recovery && (
          <section>
            Recovered the saved ride. Tracking resumes when you tap Resume.
          </section>
        )}
        {guidance}
        {stage && (
          <div className="guide">
            <Activity />
            <b>{stage.title}</b>
            {stage.left > 0 && <span>{timer(stage.left)}</span>}
          </div>
        )}
        {r.recordCircuit && (
          <div className="guide">
            <Repeat />
            Recording circuit · {r.name}
          </div>
        )}
        <div
          className="metrics"
          style={{
            gridTemplateColumns: "repeat(" + layout.columns + ",minmax(0,1fr))",
            fontSize: layout.size + "em",
          }}
        >
          {layout.fields.map((f) => (
            <section key={f} className={f === "Speed" ? "speedometer" : ""}>
              {f === "Speed" ? (
                <Dial value={data.Speed[0]} unit={u.s} />
              ) : (
                <>
                  <small>
                    {f} {data[f][1]}
                  </small>
                  <strong>{data[f][0]}</strong>
                </>
              )}
            </section>
          ))}
        </div>
        {(layout.map || guide) && (!focused || guide || showMap) && (
          <MapView
            fullscreen={focused ? showMap : undefined}
            onFullscreen={focused ? setShowMap : undefined}
            line={selected?.line}
            overlay={
              <>
                {guidance}
                <div className="guide">
                  <b>
                    {data.Speed[0]} {u.s}
                  </b>
                  <span>
                    {data.Distance[0]} {u.d} · {data.Elapsed[0]}
                  </span>
                </div>
              </>
            }
            track={track.current}
            fix={fix}
            tiles={s.tiles}
          />
        )}
        {paused && !r.automatic && navigation && (
          <Navigation
            destination={
              selected ? selected.line[0].lat + ", " + selected.line[0].lon : ""
            }
          />
        )}
        <div className="controls">
          {paused && !r.automatic && (
            <button
              className="link"
              onClick={() => showNavigation(!navigation)}
            >
              <Compass size={17} />
              {navigation ? "Hide directions" : "Directions"}
            </button>
          )}
          {focused && (
            <div className="ride-tools">
              {layout.map && !guide && (
                <button onClick={() => setShowMap(true)} aria-label="Full map">
                  <MapPinned size={19} />
                  Map
                </button>
              )}
              {s.pages.length > 1 && (
                <button
                  disabled={!paused && (speed ?? 0) > 0.4}
                  onClick={() => setPage(1)}
                >
                  <Activity size={18} />
                  More metrics
                </button>
              )}
            </div>
          )}
          {!focused && s.pages.length > 1 && (
            <div className="pills">
              {s.pages.map((_, i) => (
                <button
                  key={i}
                  aria-pressed={i === page}
                  disabled={!paused && (speed ?? 0) > 0.4}
                  onClick={() => setPage(i)}
                >
                  {i === 0 ? "Overview" : "Page " + (i + 1)}
                </button>
              ))}
            </div>
          )}
          <div className="actions">
            <button
              className="primary"
              disabled={r.state === "finished"}
              onClick={() => {
                setRecovery(false);
                showNavigation(false);
                session.change(paused ? "recording" : "paused");
              }}
            >
              {paused ? <Play /> : <Pause />}
              {paused ? "Resume" : "Pause"}
            </button>
            <button
              disabled={r.state === "finished"}
              onClick={() => {
                if (confirm("Finish and save this ride?"))
                  session.change("finished");
              }}
            >
              <Square size={18} />
              Finish
            </button>
            {paused && (
              <button className="danger" onClick={() => discard().catch(fail)}>
                Discard
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }
  const back = detail || library || selected || medals || workout;
  return (
    <div data-theme={s.theme}>
      {r ? (
        dashboard(r)
      ) : (
        <>
          <main>
            <header>
              <div className="brand">
                <img src="./icon-192.png" alt="" />
                Pace
              </div>
              {gps}
            </header>
            {back && (
              <button
                className="link"
                onClick={() => {
                  if (detail) setDetail(undefined);
                  else if (selected) select(undefined);
                  else if (medals) showMedals(false);
                  else if (workout) setWorkout(undefined);
                  else showLibrary(false);
                }}
              >
                <ChevronLeft />
                Back
              </button>
            )}
            {detail ? (
              <Detail
                r={detail}
                savePower={async (averageWatts) => {
                  const next = { ...detail, averageWatts };
                  await db.record(next, detail);
                  setDetail(next);
                  await refresh();
                }}
                saveCircuit={async () => {
                  const circuit = circuitFrom(detail, track.current);
                  if (!circuit) {
                    notify(
                      "A circuit needs at least 100 m of connected GPS track.",
                    );
                    return;
                  }
                  const name = prompt("Name your circuit", detail.name)
                    ?.trim()
                    .slice(0, 100);
                  if (!name) return;
                  const saved = { ...circuit, name };
                  await db.saveRoute(saved);
                  setRoutes((prev) => [saved, ...prev]);
                  setDetail(undefined);
                  select(saved);
                  window.scrollTo(0, 0);
                }}
                circuit={routes.find(
                  (v) =>
                    v.circuit && (v.id === detail.id || v.id === detail.route),
                )}
                viewCircuit={(v) => {
                  setDetail(undefined);
                  select(v);
                  window.scrollTo(0, 0);
                }}
                track={track.current}
                s={s}
                rename={async () => {
                  const name = prompt("Ride name", detail.name)
                    ?.trim()
                    .slice(0, 100);
                  if (name) {
                    const next = { ...detail, name };
                    await db.record(next, detail);
                    setDetail(next);
                    await refresh();
                  }
                }}
                erase={async () => {
                  if (confirm("Permanently delete this ride?")) {
                    await db.remove(detail);
                    setDetail(undefined);
                    await refresh();
                  }
                }}
              />
            ) : medals ? (
              <Awards data={badges} />
            ) : workout ? (
              <WorkoutPreview workout={workout} start={() => begin()} />
            ) : selected ? (
              routeView
            ) : library ? (
              routeList
            ) : tab === "Home" ? (
              home
            ) : tab === "Ride" ? (
              rideView
            ) : tab === "Coach" ? (
              <Coach
                data={data}
                plan={plan}
                update={(plan) => update({ plan })}
                saving={savingPlan}
                imperial={s.imperial}
                feeling={feeling}
                checkIn={(feeling) => setCheck({ day: data.today, feeling })}
              />
            ) : tab === "History" ? (
              <History s={s} rides={rides} open={(v) => open(v).catch(fail)} />
            ) : (
              <Preferences
                s={s}
                update={update}
                connected={connected}
                pair={(k) => pair(k).catch(fail)}
                backup={() =>
                  db
                    .exportData()
                    .then((data) => download("pace-backup.json", data))
                    .catch(fail)
                }
                restore={(file) => {
                  if (
                    confirm(
                      "Import rides and routes and replace your preferences?",
                    )
                  )
                    file
                      .text()
                      .then(db.restore)
                      .then(refresh)
                      .then(() => notify("Backup restored"))
                      .catch(() =>
                        notify(
                          "Unable to restore this backup. Check the file and available storage.",
                        ),
                      );
                }}
              />
            )}
          </main>
          <nav>
            {(Object.keys(tabs) as Tab[]).map((t) => {
              const Icon = tabs[t];
              return (
                <button
                  key={t}
                  aria-current={tab === t ? "page" : undefined}
                  onClick={() => reset(t)}
                >
                  <Icon />
                  {t}
                </button>
              );
            })}
          </nav>
        </>
      )}
      {message && (
        <div role="alert">
          {message}
          <button onClick={() => notify("")}>Close</button>
        </div>
      )}
    </div>
  );
}
window.addEventListener("unhandledrejection", (e) => {
  alert("Operation failed. Check local storage and reload.");
  console.error(e.reason);
});
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(console.error);
