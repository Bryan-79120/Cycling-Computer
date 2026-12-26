import { useEffect, useRef, useState } from "react";
import {
  sample,
  transition,
  valid,
  type Point,
  type Fix,
  type Ride,
  type Sensor,
  type Settings,
} from "./model";
import { record } from "./storage";
export function useSession(
  settings: Settings,
  track: { current: Point[] },
  changed: (r: Ride) => void,
  fail: (reason: unknown) => void,
) {
  const [ride, setRide] = useState<Ride>();
  const [fix, setFix] = useState<Fix>();
  const [status, setStatus] = useState("Check GPS");
  const [now, setNow] = useState(Date.now);
  const [wake, setWake] = useState(false);
  const current = useRef<Ride>(undefined);
  const sensor = useRef<Sensor>({});
  const timestamps = useRef<Partial<Record<keyof Sensor, number>>>({});
  function updateSensor(values: Sensor) {
    Object.assign(sensor.current, values);
    for (const key of Object.keys(values) as (keyof Sensor)[])
      timestamps.current[key] = Date.now();
  }
  function liveSensors() {
    const data = { ...sensor.current };
    for (const key of Object.keys(data) as (keyof Sensor)[])
      if (Date.now() - (timestamps.current[key] ?? 0) > 10000) delete data[key];
    return data;
  }
  const prefs = useRef(settings);
  prefs.current = settings;
  const queue = useRef(Promise.resolve());
  const blocked = useRef(false);
  const watcher = useRef<number>(undefined);
  function save(next: Ride, prev?: Ride) {
    if (next.last && next.count !== prev?.count) track.current.push(next.last);
    current.current = next;
    setRide(next);
    queue.current = queue.current
      .then(async () => {
        if (blocked.current) return;
        await record(next, prev);
        if (next.state === "finished") {
          current.current = undefined;
          setRide(undefined);
          changed(next);
          stopGPS();
        }
      })
      .catch((e) => {
        blocked.current = true;
        stopGPS();
        setStatus("Save failed");
        fail(e instanceof Error ? e.message : "Storage error");
      });
    return queue.current;
  }
  function stopGPS() {
    if (watcher.current != null)
      navigator.geolocation.clearWatch(watcher.current);
    watcher.current = undefined;
    setFix(undefined);
    setStatus("Check GPS");
  }
  function gps() {
    if (watcher.current != null || blocked.current) return;
    if (!navigator.geolocation) {
      setStatus("GPS unavailable");
      return;
    }
    setStatus("Finding GPS");
    watcher.current = navigator.geolocation.watchPosition(
      ({ coords: c, timestamp: t }) => {
        const f: Fix = {
          t,
          lat: c.latitude,
          lon: c.longitude,
          accuracy: c.accuracy,
          alt: c.altitude ?? undefined,
          speed:
            c.speed != null && c.speed >= 0 && c.speed < 40
              ? c.speed
              : undefined,
        };
        if (!valid(f, prefs.current, Date.now())) {
          setStatus("Poor GPS");
          setFix(undefined);
          return;
        }
        setFix(f);
        setStatus("GPS ready");
        const r = current.current;
        if (r && !blocked.current) {
          const next = sample(r, f, prefs.current, liveSensors());
          if (next !== r) save(next, r);
        }
      },
      (e) => {
        setFix(undefined);
        setStatus(e.code === 1 ? "GPS denied" : "GPS lost");
        if (e.code === 1) {
          navigator.geolocation.clearWatch(watcher.current!);
          watcher.current = undefined;
          if (current.current?.state === "recording") change("paused");
          setStatus("GPS denied");
        }
      },
      { enableHighAccuracy: prefs.current.high, maximumAge: 0, timeout: 15000 },
    );
  }
  function change(state: Ride["state"]) {
    const r = current.current;
    if (!r || blocked.current) return;
    if (state === "recording") gps();
    if (state === "paused" && !r.automatic) stopGPS();
    const next =
      state === "paused" && r.automatic
        ? { ...r, automatic: false, updated: Date.now() }
        : transition(r, state, Math.max(r.updated, Date.now()));
    if (next !== r) save(next, r);
  }
  function begin(r: Ride) {
    if (current.current || blocked.current) return;
    save(r);
    gps();
  }
  function recover(r: Ride) {
    if (current.current) return;
    if (r.state === "recording" || r.automatic)
      save({ ...transition(r, "paused", r.updated), automatic: false }, r);
    else {
      current.current = r;
      setRide(r);
    }
  }
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        if (
          current.current?.state === "recording" ||
          current.current?.automatic
        )
          change("paused");
        stopGPS();
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  });
  useEffect(() => {
    if (!ride || !settings.wake || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined,
      done = false;
    async function acquire() {
      if (document.hidden || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (done) {
          await next.release();
          return;
        }
        lock = next;
        setWake(true);
        next.onrelease = () => setWake(false);
      } catch {
        setWake(false);
      }
    }
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", acquire);
      lock?.release();
    };
  }, [!!ride, settings.wake]);
  const fresh = fix && now - fix.t < 15000 ? fix : undefined;
  return {
    ride,
    fix: fresh,
    now,
    wake,
    status: fix && !fresh ? "GPS lost" : status,
    gps,
    stopGPS,
    change,
    begin,
    recover,
    sensor,
    updateSensor,
    live: liveSensors(),
    blocked,
    queue,
    current,
  };
}
