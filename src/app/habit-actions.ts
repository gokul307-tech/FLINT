"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseHabitFormData } from "@/lib/habits/validation";
import type { HabitActionState } from "@/lib/habits/types";
import { dateInTimezone } from "@/lib/habits/dates";

async function authenticatedClient() {
  const supabase = await createClient();
  if (!supabase) return { error: "Supabase is not configured. Add the project URL and publishable key to .env.local." } as const;
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return { error: "Your session has expired. Sign in again." } as const;
  return { supabase, userId } as const;
}

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function previousDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

async function saveSchedule(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>, userId: string, habitId: string, weekdays: number[]) {
  const { data: profile } = await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle();
  const timezone = profile?.timezone || "Asia/Kolkata";
  let today: string;
  try { today = dateInTimezone(new Date(), timezone); } catch { today = dateInTimezone(new Date(), "Asia/Kolkata"); }

  const { data: current } = await supabase.from("habit_schedules").select("id, effective_from").eq("habit_id", habitId).eq("user_id", userId).is("effective_until", null).order("effective_from", { ascending: false }).limit(1).maybeSingle();
  if (current?.effective_from === today) {
    const { error } = await supabase.from("habit_schedules").update({ weekdays }).eq("id", current.id).eq("user_id", userId);
    return !error;
  }

  const { error: insertError } = await supabase.from("habit_schedules").insert({ habit_id: habitId, user_id: userId, weekdays, effective_from: today });
  if (insertError) return false;
  if (current) {
    const { error } = await supabase.from("habit_schedules").update({ effective_until: previousDate(today) }).eq("id", current.id).eq("user_id", userId);
    if (error) return false;
  }
  return true;
}

export async function saveHabitAction(_previous: HabitActionState, formData: FormData): Promise<HabitActionState> {
  const parsed = parseHabitFormData(formData);
  if ("error" in parsed && parsed.error) return { status: "error", message: parsed.error };
  const auth = await authenticatedClient();
  if ("error" in auth && auth.error) return { status: "error", message: auth.error };
  const { supabase, userId } = auth;
  const { value } = parsed;

  const { data: category, error: categoryError } = await supabase.from("categories").upsert({ user_id: userId, name: value.category }, { onConflict: "user_id,name" }).select("id").single();
  if (categoryError) return { status: "error", message: "Could not save this category. Confirm the reviewed database migration is applied." };

  const habitId = text(formData, "habitId");
  const record = {
    user_id: userId,
    category_id: category.id,
    name: value.name,
    description: value.description,
    icon: value.icon,
    color: value.color,
    tracking_type: value.trackingType,
    target_value: value.targetValue,
    target_unit: value.targetUnit,
    is_archived: value.isArchived,
    updated_at: new Date().toISOString(),
  };

  let savedId = habitId;
  if (habitId) {
    const { data, error } = await supabase.from("habits").update(record).eq("id", habitId).eq("user_id", userId).select("id").maybeSingle();
    if (error || !data) return { status: "error", message: "Could not update that habit. It may have been removed or is no longer available." };
  } else {
    const { data, error } = await supabase.from("habits").insert(record).select("id").single();
    if (error || !data) return { status: "error", message: "Could not create this habit. Confirm the database schema is ready and try again." };
    savedId = data.id;
  }

  if (value.trackingType === "flexible_schedule" && !(await saveSchedule(supabase, userId, savedId, value.weekdays))) {
    return { status: "error", message: "The habit was saved, but its schedule could not be updated. Please try saving it again." };
  }
  revalidatePath("/dashboard");
  return { status: "success", message: habitId ? "Habit updated." : "Habit created." };
}

export async function deleteHabitAction(habitId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(habitId)) return { error: "Invalid habit." };
  const auth = await authenticatedClient();
  if ("error" in auth) return { error: auth.error };
  const { error } = await auth.supabase.from("habits").delete().eq("id", habitId).eq("user_id", auth.userId);
  if (error) return { error: "Could not delete that habit. Please try again." };
  revalidatePath("/dashboard");
  return { error: null };
}

export async function setHabitArchivedAction(habitId: string, archived: boolean) {
  if (!/^[0-9a-f-]{36}$/i.test(habitId)) return { error: "Invalid habit." };
  const auth = await authenticatedClient();
  if ("error" in auth && auth.error) return { error: auth.error };
  const { error } = await auth.supabase.from("habits").update({ is_archived: archived, updated_at: new Date().toISOString() }).eq("id", habitId).eq("user_id", auth.userId);
  if (error) return { error: "Could not update that habit. Please try again." };
  revalidatePath("/dashboard");
  return { error: null };
}

export async function toggleCompletionAction(habitId: string, isComplete: boolean) {
  if (!/^[0-9a-f-]{36}$/i.test(habitId)) return { error: "Invalid habit." };
  const auth = await authenticatedClient();
  if ("error" in auth) return { error: auth.error };
  const { data: profile } = await auth.supabase.from("profiles").select("timezone").eq("id", auth.userId).maybeSingle();
  const timezone = profile?.timezone || "Asia/Kolkata";
  let completionDate: string;
  try { completionDate = dateInTimezone(new Date(), timezone); } catch { completionDate = dateInTimezone(new Date(), "Asia/Kolkata"); }
  const { error } = await auth.supabase.from("habit_completions").upsert({ habit_id: habitId, user_id: auth.userId, completion_date: completionDate, is_complete: isComplete, completed_at: isComplete ? new Date().toISOString() : null }, { onConflict: "habit_id,completion_date" });
  if (error) return { error: "Could not update completion. Please try again." };
  revalidatePath("/dashboard");
  return { error: null };
}

export async function adjustMeasurementAction(habitId: string, delta: number) {
  if (!/^[0-9a-f-]{36}$/i.test(habitId) || !Number.isFinite(delta) || Math.abs(delta) > 1000000000) return { error: "Invalid progress update." };
  const auth = await authenticatedClient();
  if ("error" in auth) return { error: auth.error };
  const { data: habit, error: habitError } = await auth.supabase.from("habits").select("id, target_value, target_unit, tracking_type").eq("id", habitId).eq("user_id", auth.userId).maybeSingle();
  if (habitError || !habit || habit.tracking_type !== "measurable_target" || !habit.target_value || !habit.target_unit) return { error: "This measurable habit is unavailable." };
  const { data: profile } = await auth.supabase.from("profiles").select("timezone").eq("id", auth.userId).maybeSingle();
  const timezone = profile?.timezone || "Asia/Kolkata";
  let measurementDate: string;
  try { measurementDate = dateInTimezone(new Date(), timezone); } catch { measurementDate = dateInTimezone(new Date(), "Asia/Kolkata"); }
  const { data: lastMeasurement, error: readError } = await auth.supabase.from("habit_measurements").select("value").eq("habit_id", habitId).eq("user_id", auth.userId).eq("measurement_date", measurementDate).order("recorded_at", { ascending: false }).limit(1).maybeSingle();
  if (readError) return { error: "Could not load today’s progress." };
  const current = Number(lastMeasurement?.value ?? 0);
  const next = Math.max(0, Math.min(Number(habit.target_value), Number((current + delta).toFixed(3))));
  const { error } = await auth.supabase.from("habit_measurements").insert({ habit_id: habitId, user_id: auth.userId, measurement_date: measurementDate, value: next, unit: habit.target_unit });
  if (error) return { error: "Could not save today’s progress." };
  revalidatePath("/dashboard");
  return { error: null };
}

export async function setMeasurementAction(habitId: string, requestedValue: number) {
  if (!/^[0-9a-f-]{36}$/i.test(habitId) || !Number.isFinite(requestedValue) || requestedValue < 0 || requestedValue > 1000000000) return { error: "Enter a progress value of zero or more." };
  const auth = await authenticatedClient();
  if ("error" in auth && auth.error) return { error: auth.error };
  const { data: habit, error: habitError } = await auth.supabase.from("habits").select("id, target_value, target_unit, tracking_type").eq("id", habitId).eq("user_id", auth.userId).maybeSingle();
  if (habitError || !habit || habit.tracking_type !== "measurable_target" || !habit.target_value || !habit.target_unit) return { error: "This measurable habit is unavailable." };
  const { data: profile } = await auth.supabase.from("profiles").select("timezone").eq("id", auth.userId).maybeSingle();
  const timezone = profile?.timezone || "Asia/Kolkata";
  let measurementDate: string;
  try { measurementDate = dateInTimezone(new Date(), timezone); } catch { measurementDate = dateInTimezone(new Date(), "Asia/Kolkata"); }
  const value = Math.min(Number(habit.target_value), Number(requestedValue.toFixed(3)));
  const { error } = await auth.supabase.from("habit_measurements").insert({ habit_id: habitId, user_id: auth.userId, measurement_date: measurementDate, value, unit: habit.target_unit });
  if (error) return { error: "Could not save today’s progress." };
  revalidatePath("/dashboard");
  return { error: null };
}
