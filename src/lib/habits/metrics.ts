import type { Habit, TrackingType } from "./types";

export function isHabitScheduledOn(habit: Habit, weekday: number) {
  return habit.trackingType !== "flexible_schedule" || habit.weekdays.includes(weekday);
}

export function getScheduledHabits(habits: Habit[], weekday: number) {
  return habits.filter((habit) => !habit.isArchived && isHabitScheduledOn(habit, weekday));
}

export function getCompletionRate(habits: Habit[]) {
  if (habits.length === 0) return 0;
  const completed = habits.filter((habit) => habit.todayComplete).length;
  return Math.round(completed / habits.length * 100);
}

export function countTrackingTypes(habits: Habit[]) {
  return habits.filter((habit) => !habit.isArchived).reduce<Record<TrackingType, number>>((counts, habit) => {
    counts[habit.trackingType] += 1;
    return counts;
  }, { simple_daily: 0, flexible_schedule: 0, measurable_target: 0 });
}
