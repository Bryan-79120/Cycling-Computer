import { Activity, Bike, Check, ChevronRight, Route } from "lucide-react";
import type { awards } from "./awards";
import { type Workout, stages } from "./workouts";
import { type Ride, energy } from "./model";
import { useState } from "react";

type Achievement = {
  name: string;
  description: string;
  art: number;
  earned: boolean;
  start?: number;
};
function Medal({ item }: { item: Achievement }) {
  return (
    <span
      aria-hidden="true"
      className={"medallion" + (item.earned ? " earned" : "")}
    >
      <span
        className="illustration"
        style={{
          backgroundPosition:
            ((item.art % 4) * 100) / 3 +
            "% " +
            [1.3, 49.6, 97.8][Math.floor(item.art / 4)] +
            "%",
        }}
      />
    </span>
  );
}

export function Awards({ data }: { data: ReturnType<typeof awards> }) {
  const month = data.monthly;
  const [selected, select] = useState<Achievement>();
  const days = (n: number) => n + " " + (n === 1 ? "day" : "days");
  const show = (item: Achievement) => (
    <button
      className="award"
      key={item.name + item.start}
      onClick={() => select(item)}
    >
      <Medal item={item} />
      <b>{item.name}</b>
      <small>{item.earned ? "Earned" : item.description}</small>
    </button>
  );
  return (
    <>
      <div className="bar">
        <h1>Badges</h1>
        <small>{data.count} earned</small>
      </div>
      <section className="monthly">
        <div className="bar">
          <h2>Monthly challenge</h2>
          {month.earned && <Check aria-label="Earned" />}
        </div>
        <button
          className="month-art"
          aria-label={"View " + month.name + " badge"}
          onClick={() => select(month)}
        >
          <Medal item={month} />
        </button>
        <h2>{month.name}</h2>
        <div className="month-goal">
          <strong>{month.progress}</strong>
          <span> / {days(month.target)}</span>
        </div>
        <progress
          aria-label="Monthly ride days"
          value={month.progress}
          max={month.target}
        />
        <p>
          {month.earned
            ? "You earned this month’s badge."
            : month.previous
              ? "You rode on " +
                days(month.previous) +
                " last month. Your goal is to match it."
              : "Your starter goal is " +
                days(month.target) +
                " of riding this month."}
        </p>
      </section>
      <section className="awards">
        <div className="bar">
          <h2>This week</h2>
          <small>Mon – Sun</small>
        </div>
        {data.weekly.map((c) => (
          <button className="challenge" key={c.id} onClick={() => select(c)}>
            <Medal item={c} />
            <div>
              <b>{c.name}</b>
              <small>{c.description}</small>
              <progress
                max={c.target}
                value={c.progress}
                aria-label={c.name + " progress"}
              />
            </div>
            <b>
              {c.earned ? (
                <Check aria-label="Earned" />
              ) : (
                c.progress + " / " + c.target
              )}
            </b>
          </button>
        ))}
      </section>
      <section>
        <h2>Milestones</h2>
        <div className="medals">{data.milestones.map(show)}</div>
      </section>
      {data.archive.length > 0 && (
        <section>
          <h2>Past challenges</h2>
          <div className="medals">{data.archive.map(show)}</div>
        </section>
      )}
      {selected && (
        <BadgeDetail item={selected} close={() => select(undefined)} />
      )}
    </>
  );
}
function BadgeDetail({
  item,
  close,
}: {
  item: Achievement;
  close: () => void;
}) {
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onClose={close}
      aria-label={item.name}
      className="award-detail"
    >
      <Medal item={item} />
      <h2>{item.name}</h2>
      <p>{item.description}</p>
      <small>
        {item.earned ? "Earned" : "In progress"}
        {item.start != null && item.art < 9
          ? " · Week of " +
            new Date(item.start).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : ""}
      </small>
      <button className="primary" onClick={close}>
        Done
      </button>
    </dialog>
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
