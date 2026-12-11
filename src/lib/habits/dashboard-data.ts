import { createClient } from "@/lib/supabase/server";
import { io } from "next/cache";
import { dateInTimezone } from "./dates";
import type { Habit, TrackingType } from "./types";

type DashboardData =
  | { status: "ready"; user: { id: string; email: string; displayName: string }; habits: Habit[]; today: string; timezone: string; greeting: string }
  | { status: "setup"; message: string }
  | { status: "error"; message: string };

function profileName(user: { email?: string; user_metadata?: Record<string, unknown> }) {
  const metadataName = user.user_metadata?.display_name;
  return typeof metadataName === "string" && metadataName.trim() ? metadataName.trim() : user.email?.split("@")[0] || "there";
}

export async function getDashboardData(): Promise<DashboardData> {
  const supabase = await createClient();
  if (!supabase) return { status: "setup", message: "Add the Supabase URL and publishable key to .env.local to connect FLINT." };

  const { data: claimData, error: claimError } = await supabase.auth.getClaims();
  const userId = claimData?.claims?.sub;
  if (claimError || !userId) return { status: "error", message: "Your session could not be verified. Please sign in again." };

  const { data: authData, error: userError } = await supabase.auth.getUser();
  if (userError || !authData.user) return { status: "error", message: "We could not load your account. Please sign in again." };

  const { data: initialProfile, error: profileError } = await supabase.from("profiles").select("display_name, timezone").eq("id", userId).maybeSingle();
  if (profileError) return { status: "setup", message: "The FLINT database schema is not ready yet. Review and apply the migration in supabase/migrations before using your account." };

  let profile = initialProfile;
  let displayName = profile?.display_name?.trim() || profileName(authData.user);
  if (!profile) {
    const { data: createdProfile, error: insertError } = await supabase.from("profiles").insert({ id: userId, display_name: displayName }).select("display_name, timezone").maybeSingle();
    if (insertError) {
      // A simultaneous request or auth trigger may have created the row first.
      const { data: existingProfile, error: retryError } = await supabase.from("profiles").select("display_name, timezone").eq("id", userId).maybeSingle();
      if (retryError || !existingProfile) return { status: "setup", message: "Your profile could not be initialized. Confirm the reviewed FLINT schema migration has been applied." };
      profile = existingProfile;
    } else {
      profile = createdProfile;
    }
    displayName = profile?.display_name?.trim() || displayName;
  }

  const timezone = profile?.timezone || "Asia/Kolkata";
  // The current date and greeting are request-specific; do not capture them
  // in Cache Components' prerendered shell.
  await io();
  let today: string;
  try { today = dateInTimezone(new Date(), timezone); } catch { today = dateInTimezone(new Date(), "Asia/Kolkata"); }
  const { data: rows, error: habitsError } = await supabase.from("habits").select("id, name, description, category_id, icon, color, tracking_type, target_value, target_unit, is_archived, categories(name)").eq("user_id", userId).order("created_at", { ascending: true });
  if (habitsError) return { status: "setup", message: "Your habit tables are unavailable. Review and apply the FLINT schema migration before managing habits." };

  const habitIds = (rows ?? []).map((row) => row.id);
  const [scheduleResult, completionResult, measurementResult] = habitIds.length ? await Promise.all([
    supabase.from("habit_schedules").select("habit_id, weekdays, effective_from, effective_until, created_at").eq("user_id", userId).in("habit_id", habitIds).lte("effective_from", today).order("effective_from", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("habit_completions").select("habit_id, is_complete").eq("user_id", userId).eq("completion_date", today).in("habit_id", habitIds),
    supabase.from("habit_measurements").select("habit_id, value, measurement_date, recorded_at").eq("user_id", userId).eq("measurement_date", today).in("habit_id", habitIds).order("recorded_at", { ascending: false }),
  ]) : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
  if (scheduleResult.error || completionResult.error || measurementResult.error) {
    return { status: "error", message: "Your habit activity could not be loaded. Try refreshing the page." };
  }

  const schedules = new Map<string, number[]>();
  for (const schedule of scheduleResult.data ?? []) {
    if (schedule.effective_until && schedule.effective_until < today) continue;
    if (!schedules.has(schedule.habit_id)) schedules.set(schedule.habit_id, schedule.weekdays);
  }
  const completions = new Map((completionResult.data ?? []).map((record) => [record.habit_id, record.is_complete]));
  const measurements = new Map<string, number>();
  for (const measurement of measurementResult.data ?? []) if (!measurements.has(measurement.habit_id)) measurements.set(measurement.habit_id, Number(measurement.value));

  const habits: Habit[] = (rows ?? []).map((row) => {
    const trackingType = row.tracking_type as TrackingType;
    const weekdays = schedules.get(row.id) ?? (trackingType === "flexible_schedule" ? [] : [0, 1, 2, 3, 4, 5, 6]);
    return {
      id: row.id, name: row.name, description: row.description, category: row.categories?.[0]?.name ?? "Personal Growth",
      icon: row.icon, color: row.color, trackingType, targetValue: row.target_value === null ? null : Number(row.target_value),
      targetUnit: row.target_unit, isArchived: row.is_archived, weekdays,
      todayComplete: trackingType === "measurable_target"
        ? Number(row.target_value ?? 0) > 0 && (measurements.get(row.id) ?? 0) >= Number(row.target_value)
        : completions.get(row.id) === true,
      currentValue: measurements.get(row.id) ?? 0,
    };
  });

  let hour = 12;
  try { hour = Number(new Intl.DateTimeFormat("en", { timeZone: timezone, hour: "2-digit", hourCycle: "h23" }).format(new Date())); } catch { /* use neutral midday greeting */ }
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return { status: "ready", user: { id: userId, email: authData.user.email ?? "", displayName }, habits, today, timezone, greeting };
}
