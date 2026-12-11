import { describe, expect, it } from "vitest";
import { getCompletionRate, getScheduledHabits } from "./metrics";
import { dateInTimezone, weekdayFromDate } from "./dates";
import { parseHabitFormData } from "./validation";
import type { Habit } from "./types";

function habitForm(entries: Record<string, string | string[]>) {
  const form = new FormData();
  for (const [key, raw] of Object.entries(entries)) {
    for (const value of Array.isArray(raw) ? raw : [raw]) form.append(key, value);
  }
  return form;
}

const simpleHabit: Habit = {
  id: "1", name: "Read", description: "", category: "Learning", icon: "▤", color: "#8DC99B",
  trackingType: "simple_daily", targetValue: null, targetUnit: null, isArchived: false,
  weekdays: [0, 1, 2, 3, 4, 5, 6], todayComplete: true, currentValue: 0,
};

describe("habit persistence input", () => {
  it("accepts a simple daily habit with no target", () => {
    const result = parseHabitFormData(habitForm({ name: "Read", category: "Learning", trackingType: "simple_daily" }));
    expect("value" in result && result.value).toMatchObject({ trackingType: "simple_daily", targetValue: null, targetUnit: null });
  });

  it("stores selected flexible weekdays and rejects an empty schedule", () => {
    const valid = parseHabitFormData(habitForm({ name: "Run", category: "Fitness", trackingType: "flexible_schedule", weekdays: ["1", "3", "5", "3"] }));
    expect("value" in valid ? valid.value?.weekdays : undefined).toEqual([1, 3, 5]);
    const invalid = parseHabitFormData(habitForm({ name: "Run", category: "Fitness", trackingType: "flexible_schedule" }));
    expect("error" in invalid && invalid.error).toContain("weekday");
  });

  it("requires positive measurable targets and units", () => {
    const valid = parseHabitFormData(habitForm({ name: "Water", category: "Health", trackingType: "measurable_target", targetValue: "2", targetUnit: "litres" }));
    expect("value" in valid && valid.value).toMatchObject({ trackingType: "measurable_target", targetValue: 2, targetUnit: "litres" });
    const invalid = parseHabitFormData(habitForm({ name: "Water", category: "Health", trackingType: "measurable_target", targetValue: "0", targetUnit: "litres" }));
    expect("error" in invalid && invalid.error).toContain("greater than zero");
  });
});

describe("schedule and completion calculations", () => {
  const flexible = { ...simpleHabit, id: "2", trackingType: "flexible_schedule" as const, weekdays: [1, 3, 5], todayComplete: false };

  it("does not schedule a flexible habit on rest days", () => {
    expect(getScheduledHabits([simpleHabit, flexible], 2)).toEqual([simpleHabit]);
    expect(getScheduledHabits([simpleHabit, flexible], 3)).toHaveLength(2);
  });

  it("calculates an empty state and completion rate from the supplied records", () => {
    expect(getCompletionRate([])).toBe(0);
    expect(getCompletionRate([simpleHabit, flexible])).toBe(50);
    expect(getScheduledHabits([{ ...simpleHabit, isArchived: true }], 1)).toEqual([]);
  });
});

describe("timezone date handling", () => {
  it("uses the profile timezone at midnight boundaries", () => {
    const instant = new Date("2026-12-09T19:00:00.000Z");
    expect(dateInTimezone(instant, "Asia/Kolkata")).toBe("2026-12-10");
    expect(dateInTimezone(instant, "America/Los_Angeles")).toBe("2026-12-09");
    expect(weekdayFromDate("2026-12-10")).toBe(4);
  });
});
