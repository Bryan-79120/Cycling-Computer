import {
  Activity,
  Bike,
  Check,
  ChevronRight,
  Flag,
  Mountain,
  Repeat,
  Route,
  Star,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { type ChallengeId, type awards } from "./awards";
import { type Workout, stages } from "./workouts";
import { type Ride, energy } from "./model";

const icons = [
  Bike,
  Star,
  Route,
  Mountain,
  Repeat,
  Zap,
  Flag,
  Activity,
  Trophy,
];
function Medal({
  Icon,
  earned,
  index,
}: {
  Icon: LucideIcon;
  earned: boolean;
  index: number;
}) {
  return (
    <span className={"medal tone" + (index % 3) + (earned ? " earned" : "")}>
      <Icon size={24} />
    </span>
  );
}

export function Awards({
  data,
  join,
}: {
  data: ReturnType<typeof awards>;
  join: (id: ChallengeId) => void;
}) {
  return (
    <>
      <h1>Badges</h1>
      <section className="awards">
        <div className="bar">
          <h2>Challenges</h2>
          <small>{data.count} earned</small>
        </div>
        <p>
          Join a challenge to start a seven-day window. Each one earns a badge.
        </p>
        {data.weekly.map((c, i) => (
          <div className="challenge" key={c.id}>
            <Medal Icon={icons[i + 6]} index={i} earned={c.earned} />
            <div>
              <b>{c.name}</b>
              <small>{c.description}</small>
              {c.started != null && (
                <>
                  <progress
                    max={c.target}
                    value={c.progress}
                    aria-label={c.name + " progress"}
                  />
                  <small>
                    {c.progress} / {c.target} ·{" "}
                    {c.earned
                      ? "Complete"
                      : c.expired
                        ? "Ended"
                        : "Ends " +
                          new Date(c.end!).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                          })}
                  </small>
                </>
              )}
            </div>
            {c.earned ? (
              <Check aria-label="Earned" />
            ) : c.started == null || c.expired ? (
              <button aria-label={"Join " + c.name} onClick={() => join(c.id)}>
                {c.expired ? "Retry" : "Join"}
              </button>
            ) : null}
          </div>
        ))}
      </section>
      <section>
        <h2>Milestones</h2>
        <div className="medals">
          {data.milestones.map((m, i) => (
            <div key={m.name}>
              <Medal Icon={icons[i]} index={i} earned={m.earned} />
              <b>{m.name}</b>
              <small>{m.earned ? "Earned" : m.description}</small>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function Workouts({
  list,
  choose,
}: {
  list: Workout[];
  choose: (w: Workout) => void;
}) {
  return (
    <section className="workouts">
      <div className="bar">
        <h2>Suggested workouts</h2>
        <Activity size={20} />
      </div>
      {list.length ? (
        list.map((w, i) => (
          <button key={w.name} className="row" onClick={() => choose(w)}>
            <span className={"badge tone" + i}>
              {i === 0 ? <Bike /> : i === 1 ? <Route /> : <Activity />}
            </span>
            <span>
              {w.name}
              <small>
                {w.minutes} min ·{" "}
                {w.name === "Easy spin"
                  ? "Relaxed pace"
                  : w.name === "Steady ride"
                    ? "Build endurance"
                    : "Find your pedal rhythm"}
              </small>
            </span>
            <ChevronRight size={18} />
          </button>
        ))
      ) : (
        <p>
          Take a break today. Check in with Coach again when you feel ready.
        </p>
      )}
    </section>
  );
}

export function WorkoutPreview({
  workout,
  start,
}: {
  workout: Workout;
  start: () => void;
}) {
  return (
    <>
      <h1>{workout.name}</h1>
      <section>
        <div className="bar">
          <h2>{workout.minutes} min</h2>
          <Activity />
        </div>
        {stages(workout).map((stage, i) => (
          <div key={i} className="row">
            <span>{stage.title}</span>
            {stage.minutes} min
          </div>
        ))}
        <p>
          Follow the prompts at a comfortable effort. The timer counts moving
          time.
        </p>
        <button className="primary" onClick={start}>
          Start workout
        </button>
      </section>
    </>
  );
}

export function Energy({
  ride,
  save,
}: {
  ride: Ride;
  save: (watts?: number) => void;
}) {
  const kJ = energy(ride);
  return (
    <section className="energy">
      <div className="bar">
        <h2>Energy</h2>
        <strong>
          {kJ == null ? "—" : Math.round(kJ)} <small>kJ</small>
        </strong>
      </div>
      <p>
        {ride.averageWatts != null
          ? "Estimated from " + ride.averageWatts + " W over moving time."
          : ride.workKJ != null
            ? "Mechanical work from recorded power · " +
              Math.round((ride.measuredMs ?? 0) / 1000) +
              " seconds of readings."
            : "Connect a power meter for live work or enter average power from your bike computer."}
      </p>
      {ride.moving > 0 && (
        <form
          key={ride.averageWatts}
          onSubmit={(e) => {
            e.preventDefault();
            const value = new FormData(e.currentTarget).get("watts");
            save(value ? Number(value) : undefined);
          }}
        >
          <input
            name="watts"
            aria-label="Average power in watts"
            type="number"
            min="0"
            max="2000"
            step="1"
            defaultValue={ride.averageWatts}
            placeholder="Average power (W)"
          />
          <button type="submit">Save</button>
          {ride.averageWatts != null && (
            <button type="button" onClick={() => save()}>
              Clear
            </button>
          )}
        </form>
      )}
    </section>
  );
}
