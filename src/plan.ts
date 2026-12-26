export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const goals = [
  "Build consistency",
  "Ride farther",
  "Take it easy",
] as const;
export const feelings = ["Fresh", "Tired", "Sore or unwell"] as const;
export type Feeling = (typeof feelings)[number];
export const defaultPlan = {
  goal: goals[0] as (typeof goals)[number],
  days: [1, 3, 5],
  minutes: 30,
  booked: -1,
  bookedWeek: 0,
  duration: 30,
};
export type Plan = typeof defaultPlan;
