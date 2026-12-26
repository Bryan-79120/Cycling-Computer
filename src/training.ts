import { periods, summary, type Ride } from "./model";

import { weekdays, type Plan, type Feeling } from "./plan";
// Calendar boundaries keep weeks aligned across daylight saving changes.
export function offsetDay(start: number, offset: number) {
  const d = new Date(start);
  d.setDate(d.getDate() + offset);
  return +d;
}
export function training(rides: Ride[], now: number) {
  const today = periods(new Date(now));
  const active = rides.filter(
    (r) => r.state === "finished" && r.moving > 0 && r.start <= now,
  );
  const span = (from: number, to: number) => {
    const list = active.filter((r) => r.start >= from && r.start < to);
    return {
      from,
      ...summary(list),
      count: list.length,
      days: new Set(list.map((r) => new Date(r.start).toDateString())).size,
      longest: Math.max(0, ...list.map((r) => r.moving)),
    };
  };
  const weeks = Array.from({ length: 4 }, (_, i) => {
    const end = offsetDay(today.Today, 1 - 7 * i);
    return span(offsetDay(end, -7), end);
  }).reverse();
  const recent = weeks[3],
    previous = weeks[2];
  const activeWeeks = weeks.filter((w) => w.count > 0).length;
  const longest = Math.max(...weeks.map((w) => w.longest));
  const base =
    activeWeeks === 0
      ? "No recent rides"
      : activeWeeks === 1
        ? "Building a routine"
        : activeWeeks < 4
          ? "Developing consistency"
          : "Consistent riding";
  return {
    today: today.Today,
    monday: offsetDay(today.Week, 7),
    weeks,
    recent,
    previous,
    activeWeeks,
    longest,
    base,
    rodeToday: active.some((r) => r.start >= today.Today),
    highLoad: previous.moving > 0 && recent.moving > previous.moving * 1.3,
  };
}
export type Training = ReturnType<typeof training>;
export function readinessScore(data: Training, feeling?: Feeling) {
  if (!feeling) return undefined;
  if (feeling === "Sore or unwell") return 1;
  if (feeling === "Tired") return 2;
  if (data.rodeToday) return 3;
  return data.highLoad ? 4 : 5;
}
export function readiness(data: Training, feeling?: Feeling) {
  if (!feeling)
    return {
      title: "Check in",
      note: "How do you feel today? Your answer guides today’s suggestion.",
    };
  if (feeling === "Sore or unwell")
    return {
      title: "Rest today",
      note: "Skip training while you feel unwell or in pain. If symptoms persist, talk to a trusted adult or a clinician.",
    };
  if (feeling === "Tired")
    return {
      title: "Take a rest day",
      note: "Rest today. If you feel comfortable, try a slow walk. Make time for sleep and check in tomorrow.",
    };
  if (data.rodeToday)
    return {
      title: "Recover today",
      note: "You’ve already ridden today. Drink some water, eat a snack and take a gentle walk if it feels good.",
    };
  if (data.highLoad)
    return {
      title: "Keep it easy",
      note: "Your moving time rose by more than 30% over the last 7 days. A slow walk or a rest day can give you a break from riding.",
    };
  return {
    title: "An easy ride is an option",
    note: "You’re feeling fresh. Ride at a comfortable pace. Afterwards, take time to cool down and rehydrate.",
  };
}

export function schedule(data: Training, plan: Plan, feeling?: Feeling) {
  const { days, duration, minutes, goal } = plan;
  const booked = plan.bookedWeek === data.monday ? plan.booked : -1;
  const recovery =
    goal === "Take it easy" || feeling === "Tired" || data.highLoad;
  const pause = feeling === "Sore or unwell";
  const baseline = data.weeks.reduce((sum, w) => sum + w.moving, 0) / 4 / 60000;
  const longest = Math.floor(data.longest / 60000);
  // Treat booked time as part of the week's budget. Never prescribe a longer
  // ride than the recorded maximum, even for a distance goal.
  const target =
    baseline > 0
      ? Math.floor(baseline * (recovery ? 0.65 : 1))
      : recovery
        ? 15
        : 30;
  const budget = Math.max(0, target - (booked < 0 ? 0 : duration));
  const limit = Math.min(
    minutes,
    data.activeWeeks ? longest : 15,
    recovery ? 20 : 60,
  );
  const candidates = days
    .filter((d) => Math.abs(d - booked) > 1 || booked === -1)
    .sort((a, b) => a - b);
  const slots: number[] = [];
  for (const day of candidates) {
    if (
      !pause &&
      slots.length < Math.min(3, Math.floor(budget / 10)) &&
      day - (slots.at(-1) ?? -2) > 1
    )
      slots.push(day);
  }
  const per = slots.length
    ? Math.min(limit, Math.floor(budget / slots.length))
    : 0;
  const longer =
    goal === "Ride farther" && !recovery && slots.length > 1 && per >= 15;
  const sessions = weekdays.map((day, index) => {
    const date = offsetDay(data.monday, index);
    if (index === booked)
      return {
        day,
        date,
        title: "Planned ride",
        minutes: duration,
        note: "Your own plan",
      };
    if (!slots.includes(index) || per < 10)
      return { day, date, title: "Rest", minutes: 0, note: "" };
    const long = longer && index === slots.at(-1);
    const time = long
      ? Math.min(limit, per + 5)
      : longer && index === slots[0]
        ? per - 5
        : per;
    return {
      day,
      date,
      title: long ? "Endurance ride" : recovery ? "Recovery spin" : "Easy ride",
      minutes: time,
      note: long
        ? "Steady pace on a familiar route"
        : recovery
          ? "Gentle effort on flat terrain"
          : "Comfortable, conversational pace",
    };
  });
  const reason = pause
    ? "Rest until you feel better. Check in again before riding."
    : booked >= 0 && duration >= target
      ? "Your planned ride covers the weekly target. Leave the other days free."
      : !slots.length || per < 10
        ? "No extra rides fit your availability and recent riding time."
        : !data.activeWeeks
          ? "Start with short, easy rides while Pace learns your routine."
          : recovery
            ? "A lighter week gives you time to recover."
            : "Based on your average moving time across the past four weeks.";
  return {
    sessions,
    reason,
    minutes: sessions.reduce((sum, s) => sum + s.minutes, 0),
  };
}
