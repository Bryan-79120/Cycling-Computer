import type { Feeling, Plan } from "./plan";
import type { Training } from "./training";
export const workoutNames = [
  "Easy spin",
  "Gentle cadence",
  "Steady ride",
  "Cadence play",
] as const;
export type Workout = { name: (typeof workoutNames)[number]; minutes: number };
export function suggestions(
  data: Training,
  plan: Plan,
  feeling?: Feeling,
): Workout[] {
  if (feeling === "Sore or unwell" || feeling === "Tired" || data.rodeToday)
    return [];
  const limit = Math.min(plan.minutes, Math.round(data.longest / 60000) || 15);
  const minutes = Math.min(limit, 15);
  const easy: Workout = { name: "Easy spin", minutes };
  if (data.highLoad || plan.goal === "Take it easy" || limit < 10)
    return [easy];
  if (limit < 20 || data.activeWeeks < 2)
    return [easy, { name: "Gentle cadence", minutes: 10 }];
  return [
    easy,
    {
      name: "Steady ride",
      minutes: Math.min(limit, plan.goal === "Ride farther" ? 45 : 30),
    },
    { name: "Cadence play", minutes: 20 },
  ];
}
export function stages(workout: Workout) {
  const total = workout.minutes;
  if (workout.name === "Easy spin")
    return [{ minutes: total, title: "Relaxed, conversational pace" }];
  if (workout.name === "Gentle cadence")
    return [
      { minutes: 3, title: "Warm up gently" },
      { minutes: 4, title: "Find a smooth pedal rhythm" },
      { minutes: 3, title: "Ease off" },
    ];
  if (workout.name === "Steady ride")
    return [
      { minutes: 5, title: "Warm up gently" },
      { minutes: total - 10, title: "Settle into a steady pace" },
      { minutes: 5, title: "Ease off" },
    ];
  return [
    { minutes: 5, title: "Warm up gently" },
    ...Array.from({ length: 4 }, () => [
      { minutes: 1, title: "Spin a little faster" },
      { minutes: 2, title: "Relax your cadence" },
    ]).flat(),
    { minutes: 3, title: "Ease off" },
  ];
}
export function phase(workout: Workout, moving: number) {
  let left = moving;
  for (const stage of stages(workout)) {
    const ms = stage.minutes * 60000;
    if (left < ms) return { title: stage.title, left: ms - left };
    left -= ms;
  }
  return { title: "Workout complete", left: 0 };
}
