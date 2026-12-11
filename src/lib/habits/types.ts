export type TrackingType = "simple_daily" | "flexible_schedule" | "measurable_target";
export type HabitActionState = { status: "idle" | "error" | "success"; message: string };
export const emptyHabitActionState: HabitActionState = { status: "idle", message: "" };

export type Habit = {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  color: string;
  trackingType: TrackingType;
  targetValue: number | null;
  targetUnit: string | null;
  isArchived: boolean;
  weekdays: number[];
  todayComplete: boolean;
  currentValue: number;
};

export const TRACKING_TYPES: TrackingType[] = ["simple_daily", "flexible_schedule", "measurable_target"];
