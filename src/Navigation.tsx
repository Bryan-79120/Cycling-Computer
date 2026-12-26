import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flag,
  MapPin,
  Navigation as Compass,
  Repeat,
  Trophy,
} from "lucide-react";
import { attempts, direction, directions, type Course } from "./course";
import { timer, units, type Ride, type Route } from "./model";
import { date } from "./Activity";

export function Navigation({ destination = "" }: { destination?: string }) {
  const [value, setValue] = useState(destination);
  const links = directions(value);
  return (
    <section className="directions">
      <div className="bar">
        <h2>Cycling directions</h2>
        <Compass size={20} />
      </div>
      <input
        placeholder="Address or destination"
        aria-label="Destination"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      {value.trim() && (
        <div className="actions">
          <a
            className="button"
            href={links.apple}
            target="_blank"
            rel="noreferrer"
          >
            Apple Maps
          </a>
          <a
            className="button"
            href={links.google}
            target="_blank"
            rel="noreferrer"
          >
            Google Maps
          </a>
        </div>
      )}
      <p>
        Opens a separate app for directions. Switching away pauses recording.
        For live guidance in Pace, choose a saved route.
      </p>
    </section>
  );
}

export function CircuitTimes({
  route,
  rides,
}: {
  route: Route;
  rides: Ride[];
}) {
  const records = attempts(route, rides);
  if (!records.length) return null;
  const best = Math.min(...records.map((v) => v.time));
  return (
    <section>
      <div className="bar">
        <h2>Circuit times</h2>
        <b className="best">
          <Trophy size={16} />
          {timer(best)} best
        </b>
      </div>
      <p>Ride from the start to the finish in order. Times include stops.</p>
      {records.map((v) => (
        <div className="row" key={v.id}>
          <span>
            {date(v.date)}
            <small>
              {v.id === route.id
                ? "Original ride"
                : v.time === best
                  ? "Personal best"
                  : "Repeat"}
            </small>
          </span>
          <b>{timer(v.time)}</b>
        </div>
      ))}
    </section>
  );
}

export function Guide({
  course,
  ride,
  imperial,
}: {
  course: Course;
  ride: Ride;
  imperial: boolean;
}) {
  const u = units(imperial);
  const p = ride.progress;
  if (!p)
    return (
      <div className="guide">
        <MapPin />
        Waiting for GPS · {course.route.name}
      </div>
    );
  const hint = direction(course, p);
  const Icon =
    hint.title === "Left bend"
      ? ArrowLeft
      : hint.title === "Right bend"
        ? ArrowRight
        : hint.title === "Off route"
          ? MapPin
          : p.time
            ? Flag
            : ArrowUp;
  const dist = (m: number) =>
    m < 500
      ? Math.round(m * u.height) + " " + u.h
      : ((m * u.factor) / 1000).toFixed(2) + " " + u.d;
  return (
    <div className="guide">
      <Icon />
      <div>
        <b>
          {hint.title}
          {!p.time && " · " + dist(hint.metres)}
        </b>
        <small>
          {p.time
            ? timer(p.time)
            : hint.title === "Off route"
              ? "Distance to route"
              : course.route.circuit && p.start == null
                ? "Timer starts near the first point"
                : hint.title === "Follow route"
                  ? course.route.name
                  : dist(Math.max(0, course.length - p.along)) + " remaining"}
        </small>
      </div>
      {course.route.circuit && p.start != null && !p.time && (
        <span>
          <Repeat size={16} />
          {timer(ride.updated - p.start)}
        </span>
      )}
    </div>
  );
}
