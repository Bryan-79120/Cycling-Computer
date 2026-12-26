import { useState } from "react";
import {
  Activity,
  Bike,
  CalendarDays,
  Check,
  ChevronRight,
  Moon,
  Sun,
  TrendingUp,
} from "lucide-react";
import { units } from "./model";
import { readiness, readinessScore, schedule, type Training } from "./training";
import { feelings, goals, weekdays, type Feeling, type Plan } from "./plan";

type Props = {
  data: Training;
  plan: Plan;
  saving: boolean;
  update: (plan: Plan) => void;
  imperial: boolean;
  feeling?: Feeling;
  checkIn: (feeling: Feeling) => void;
};
const shortDate = (t: number) =>
  new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const duration = (minutes: number) =>
  minutes < 60
    ? minutes + " min"
    : Math.floor(minutes / 60) + "h " + (minutes % 60) + "m";
const metrics = ["Distance", "Moving time", "Climbing"] as const;

function Trends({ data, imperial }: { data: Training; imperial: boolean }) {
  const [metric, select] = useState<(typeof metrics)[number]>("Distance");
  const u = units(imperial);
  const value = (w: Training["recent"]) =>
    metric === "Distance"
      ? (w.distance * u.factor) / 1000
      : metric === "Moving time"
        ? w.moving / 60000
        : w.gain * u.height;
  const format = (v: number) =>
    metric === "Distance"
      ? v.toFixed(1) + " " + u.d
      : metric === "Moving time"
        ? duration(Math.round(v))
        : Math.round(v) + " " + u.h;
  const peak = Math.max(...data.weeks.map(value), 1);
  const recent = value(data.recent),
    previous = value(data.previous);
  const change = previous
    ? Math.round(((recent - previous) / previous) * 100)
    : null;
  return (
    <section className="trends">
      <div className="bar">
        <h2>Training trends</h2>
        <TrendingUp size={20} />
      </div>
      <div className="pills">
        {metrics.map((m) => (
          <button key={m} aria-pressed={m === metric} onClick={() => select(m)}>
            {m}
          </button>
        ))}
      </div>
      <div className="bar">
        <strong>{format(recent)}</strong>
        <small>Last 7 days</small>
      </div>
      <small>
        {change === null
          ? "No earlier " + metric.toLowerCase() + " to compare"
          : change === 0
            ? "Steady vs previous 7 days"
            : (change > 0 ? "+" : "") + change + "% vs previous 7 days"}
      </small>
      <div className="trend-bars">
        {data.weeks.map((w) => (
          <div key={w.from}>
            <b>{format(value(w))}</b>
            <div className="trend-track">
              <i style={{ height: (value(w) / peak) * 100 + "%" }} />
            </div>
            <small>{shortDate(w.from)}</small>
          </div>
        ))}
      </div>
      <small>Four 7-day periods · Dates show the start of each period</small>
    </section>
  );
}

export function CoachCard({
  data,
  feeling,
  open,
}: {
  data: Training;
  feeling?: Feeling;
  open: () => void;
}) {
  return (
    <button className="row route coach-card" onClick={open}>
      <span className="badge">
        <Activity />
      </span>
      <span>
        Training coach
        <small>
          {feeling
            ? readiness(data, feeling).title
            : "Check readiness & plan next week"}
        </small>
      </span>
      <ChevronRight />
    </button>
  );
}

export function Coach({
  data,
  plan,
  saving,
  update,
  imperial,
  feeling,
  checkIn,
}: Props) {
  const advice = readiness(data, feeling);
  const score = readinessScore(data, feeling);
  const week = schedule(data, plan, feeling);
  const change = (next: Partial<Plan>) => update({ ...plan, ...next });
  const end = week.sessions[6].date;
  return (
    <>
      <h1>Coach</h1>
      <section className="check-in">
        <div className="bar">
          <h2>Ready to train?</h2>
          <Sun size={21} />
        </div>
        <p>How do you feel today?</p>
        <div className="pills">
          {feelings.map((f) => (
            <button
              key={f}
              aria-pressed={feeling === f}
              onClick={() => checkIn(f)}
            >
              {f}
            </button>
          ))}
        </div>
        {feeling && (
          <div aria-live="polite" className="advice">
            <div className="bar">
              <b>{advice.title}</b>
              <strong className="score">
                {score}
                <small> / 5</small>
              </strong>
            </div>
            <div
              className="scorebar"
              aria-label={"Readiness " + score + " out of 5"}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <i key={n} className={n <= score! ? "filled" : ""} />
              ))}
            </div>
            <p>{advice.note}</p>
          </div>
        )}
        <small>
          {feeling
            ? "Readiness guide · 1 means rest, 5 means an easy ride is an option."
            : "Check in for a readiness score based on how you feel and your recent rides."}
        </small>
      </section>
      <section className="base">
        <div className="bar">
          <h2>Cycling base</h2>
          <small>Last 28 days</small>
        </div>
        <b>{data.base}</b>
        <div className="base-stats">
          <div>
            <small>Active weeks</small>
            <b>{data.activeWeeks} / 4</b>
          </div>
          <div>
            <small>Ride days</small>
            <b>{data.weeks.reduce((sum, w) => sum + w.days, 0)}</b>
          </div>
          <div>
            <small>Longest ride</small>
            <b>{duration(Math.round(data.longest / 60000))}</b>
          </div>
        </div>
        <p>
          Your base reflects how often you ride. Fitness also depends on effort
          and recovery.
        </p>
      </section>
      <Trends data={data} imperial={imperial} />
      <section className="planning">
        <div className="bar">
          <h2>Next week</h2>
          <CalendarDays size={21} />
        </div>
        <p>
          {shortDate(data.monday)} – {shortDate(end)}
        </p>
        <label>
          Goal
          <select
            value={plan.goal}
            onChange={(e) => change({ goal: goals[e.target.selectedIndex] })}
          >
            {goals.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Time per ride
          <select
            value={plan.minutes}
            onChange={(e) => change({ minutes: +e.target.value })}
          >
            {[15, 20, 30, 45, 60].map((n) => (
              <option key={n} value={n}>
                Up to {n} min
              </option>
            ))}
          </select>
        </label>
        <label>
          Planned ride
          <select
            value={plan.booked}
            onChange={(e) =>
              change({ booked: +e.target.value, bookedWeek: data.monday })
            }
          >
            <option value={-1}>None</option>
            {weekdays.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>
        {plan.booked >= 0 && (
          <label>
            Planned time
            <select
              value={plan.duration}
              onChange={(e) => change({ duration: +e.target.value })}
            >
              {[15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240].map((n) => (
                <option value={n} key={n}>
                  {duration(n)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="bar">
          <p>Available days</p>
          <small role="status">{saving ? "Saving…" : "Plan saved"}</small>
        </div>
        <div className="availability">
          {weekdays.map((day, i) => (
            <button
              key={day}
              aria-pressed={plan.days.includes(i) || plan.booked === i}
              disabled={plan.booked === i}
              onClick={() =>
                change({
                  days: plan.days.includes(i)
                    ? plan.days.filter((d) => d !== i)
                    : [...plan.days, i],
                })
              }
            >
              {day}
            </button>
          ))}
        </div>
      </section>
      <section className="schedule">
        <div className="bar">
          <h2>Your plan</h2>
          <b>{duration(week.minutes)}</b>
        </div>
        <p>{week.reason}</p>
        {week.sessions.map((session) => (
          <div
            className={"session " + (session.minutes ? "active" : "")}
            key={session.date}
          >
            <div>
              <b>{session.day}</b>
              <small>{shortDate(session.date)}</small>
            </div>
            {session.minutes ? (
              session.title === "Planned ride" ? (
                <Check />
              ) : (
                <Bike />
              )
            ) : (
              <Moon />
            )}
            <div>
              <b>{session.title}</b>
              {session.note && <small>{session.note}</small>}
            </div>
            {session.minutes > 0 && <b>{duration(session.minutes)}</b>}
          </div>
        ))}
        <small>
          Suggestions update with your rides, availability and check-in. Take
          extra rest whenever you need it.
        </small>
      </section>
    </>
  );
}
