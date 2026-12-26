import { type Ride } from "./model";
import { offsetDay } from "./training";
export const challenges = [
  {
    id: "days",
    name: "Two days out",
    description: "Ride on two different days",
    target: 2,
  },
  {
    id: "routes",
    name: "Explorer",
    description: "Ride two saved routes",
    target: 2,
  },
  {
    id: "workouts",
    name: "In the groove",
    description: "Complete two suggested workouts",
    target: 2,
  },
] as const;
export type ChallengeId = (typeof challenges)[number]["id"];
export type Entries = Partial<Record<ChallengeId, number>>;
export function awards(rides: Ride[], entries: Entries, now: number) {
  const active = rides.filter(
    (r) => r.state === "finished" && r.moving > 0 && r.distance > 0,
  );
  const milestones = [
    {
      name: "First ride",
      description: "Record a ride",
      earned: active.length >= 1,
    },
    {
      name: "High five",
      description: "Save five rides",
      earned: active.length >= 5,
    },
    {
      name: "Ten kilometres",
      description: "Cover 10 km in total",
      earned: active.reduce((sum, r) => sum + r.distance, 0) >= 10000,
    },
    {
      name: "Hill climber",
      description: "Gain 100 m in total",
      earned: active.reduce((sum, r) => sum + r.gain, 0) >= 100,
    },
    {
      name: "Full circle",
      description: "Finish a timed circuit",
      earned: active.some((r) => !!r.progress?.time),
    },
    {
      name: "First workout",
      description: "Finish a suggested ride",
      earned: active.some(
        (r) => r.workout && r.moving >= r.workout.minutes * 60000,
      ),
    },
  ];
  const weekly = challenges.map((c) => {
    const started = entries[c.id];
    const end = started == null ? undefined : offsetDay(started, 7);
    const eligible = active.filter(
      (r) =>
        started != null &&
        end != null &&
        r.start >= started &&
        r.start < end &&
        r.start <= now,
    );
    const value =
      c.id === "days"
        ? new Set(eligible.map((r) => new Date(r.start).toDateString())).size
        : c.id === "routes"
          ? new Set(
              eligible
                .filter(
                  (r) => r.route && r.progress?.along && r.progress.gap <= 40,
                )
                .map((r) => r.route),
            ).size
          : eligible.filter(
              (r) => r.workout && r.moving >= r.workout.minutes * 60000,
            ).length;
    return {
      ...c,
      earned: value >= c.target,
      progress: Math.min(value, c.target),
      end,
      started,
      expired: end != null && now >= end,
    };
  });
  return {
    weekly,
    milestones,
    count: [...weekly, ...milestones].filter((a) => a.earned).length,
  };
}
