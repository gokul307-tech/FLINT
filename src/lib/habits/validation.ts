import { TRACKING_TYPES, type TrackingType } from "./types";

export function parseHabitFormData(formData: FormData) {
  const text = (key: string) => String(formData.get(key) ?? "").trim();
  const name = text("name");
  const description = text("description");
  const category = text("category");
  const icon = text("icon") || "✳";
  const color = text("color") || "#8DC99B";
  const trackingType = text("trackingType");
  const rawTarget = text("targetValue");
  const targetValue = rawTarget ? Number(rawTarget) : null;
  const targetUnit = text("targetUnit");
  const weekdays = [...new Set(formData.getAll("weekdays").map(String).map(Number))];

  if (name.length < 1 || name.length > 120) return { error: "Habit names must be between 1 and 120 characters." } as const;
  if (description.length > 500) return { error: "Descriptions must be 500 characters or fewer." } as const;
  if (category.length < 1 || category.length > 60) return { error: "Choose or enter a category up to 60 characters." } as const;
  if (!TRACKING_TYPES.includes(trackingType as TrackingType)) return { error: "Choose a valid habit tracking type." } as const;
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: "Choose a valid habit color." } as const;

  if (trackingType === "measurable_target") {
    if (targetValue === null || !Number.isFinite(targetValue) || targetValue <= 0 || targetValue > 1000000000) return { error: "Enter a target greater than zero." } as const;
    if (!targetUnit || targetUnit.length > 30) return { error: "Enter a measurement unit up to 30 characters." } as const;
  }
  if (trackingType === "flexible_schedule" && (!weekdays.length || weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6))) {
    return { error: "Select at least one valid weekday." } as const;
  }

  return { value: {
    name, description, category, icon: icon.slice(0, 8), color,
    trackingType: trackingType as TrackingType,
    targetValue: trackingType === "measurable_target" ? targetValue : null,
    targetUnit: trackingType === "measurable_target" ? targetUnit : null,
    weekdays: trackingType === "flexible_schedule" ? weekdays : [],
    isArchived: formData.get("isArchived") === "on",
  } } as const;
}
