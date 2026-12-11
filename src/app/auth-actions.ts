"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validateDisplayName, validateEmail, validatePassword } from "@/lib/auth-validation";
import type { AuthActionState } from "@/lib/auth-types";

function getEmailRedirectUrl() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
  return new URL("/auth/callback?next=/dashboard", siteUrl).toString();
}

function errorDetails(error: unknown) {
  if (!error || typeof error !== "object") return { message: "", code: "", status: 0 };
  const value = error as { message?: unknown; code?: unknown; status?: unknown; statusCode?: unknown };
  return {
    message: typeof value.message === "string" ? value.message.toLowerCase() : "",
    code: typeof value.code === "string" ? value.code.toLowerCase() : "",
    status: Number(value.status ?? value.statusCode ?? 0),
  };
}

function isRateLimit(error: unknown) {
  const details = errorDetails(error);
  return details.status === 429 || details.code.includes("rate_limit") || details.message.includes("rate limit") || details.message.includes("too many requests");
}

function isExistingEmail(error: unknown) {
  const details = errorDetails(error);
  return [details.code, details.message].some((value) => value.includes("user_already_exists") || value.includes("email_exists") || value.includes("already registered"));
}

function isInvalidEmail(error: unknown) {
  const details = errorDetails(error);
  return [details.code, details.message].some((value) => value.includes("email_address_invalid") || value.includes("invalid email"));
}

function isNetworkOrServiceError(error: unknown) {
  const details = errorDetails(error);
  return details.status >= 500 || /network|fetch|timeout|failed to fetch|service unavailable/.test(`${details.code} ${details.message}`);
}

function signupError(error: unknown): AuthActionState {
  if (isRateLimit(error)) return { status: "error", message: "We’ve sent too many confirmation emails recently. Please wait a few minutes before trying again." };
  if (isExistingEmail(error)) return { status: "error", message: "An account with this email already exists. Sign in instead, or request a confirmation email if you haven’t confirmed it yet." };
  if (isInvalidEmail(error)) return { status: "error", message: "That email address doesn’t look valid. Check it and try again." };
  if (isNetworkOrServiceError(error)) return { status: "error", message: "We couldn’t reach the sign-up service. Check your connection and try again shortly." };
  return { status: "error", message: "We couldn’t create your account. Check your details and try again." };
}

function loginError(error: unknown): AuthActionState {
  const details = errorDetails(error);
  if (details.code.includes("email_not_confirmed") || details.message.includes("email not confirmed")) {
    return { status: "error", message: "Please confirm your email before signing in. You can request a new confirmation email below.", canResendConfirmation: true };
  }
  if (isInvalidEmail(error)) return { status: "error", message: "That email address doesn’t look valid. Check it and try again." };
  if (isNetworkOrServiceError(error) || details.status === 429) return { status: "error", message: "The sign-in service is temporarily unavailable. Check your connection and try again shortly." };
  // Supabase deliberately uses one response for unknown users and wrong passwords.
  return { status: "error", message: "Email or password is incorrect. Please check your details and try again." };
}

export async function signUpAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const displayName = String(formData.get("displayName") ?? "");
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const passwordConfirmation = String(formData.get("passwordConfirmation") ?? "");

  const inputError = validateDisplayName(displayName) ?? validateEmail(email) ?? validatePassword(password);
  if (inputError) return { status: "error", message: inputError.message, fieldError: inputError };
  if (password !== passwordConfirmation) {
    return { status: "error", message: "Your passwords do not match.", fieldError: { field: "password", message: "Your passwords do not match." } };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return { status: "error", message: "We couldn’t reach the sign-up service. Check your connection and try again shortly." };
  }
  if (!supabase) return { status: "error", message: "Supabase is not configured. Add the required settings to .env.local." };

  let data;
  let error;
  try {
    ({ data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName.trim() }, emailRedirectTo: getEmailRedirectUrl() },
    }));
  } catch {
    return signupError(new Error("network error"));
  }

  if (error) return signupError(error);

  if (data.session && data.user) {
    // The database trigger creates the profile. This upsert safely synchronizes
    // the display name when the migration is installed and RLS permits the user.
    try {
      await supabase.from("profiles").upsert({ id: data.user.id, display_name: displayName.trim() }, { onConflict: "id" });
    } catch {
      // Profile synchronization is retried by the authenticated dashboard flow.
    }
    redirect("/dashboard");
  }

  return { status: "success", message: "Your account is ready. Check your email to confirm it, then sign in." };
}

export async function signInAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const inputError = validateEmail(email);
  if (inputError) return { status: "error", message: inputError.message, fieldError: inputError };
  if (!password) return { status: "error", message: "Enter your password.", fieldError: { field: "password", message: "Enter your password." } };

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return { status: "error", message: "The sign-in service is temporarily unavailable. Check your connection and try again shortly." };
  }
  if (!supabase) return { status: "error", message: "Supabase is not configured. Add the required settings to .env.local." };

  let data;
  let error;
  try {
    ({ data, error } = await supabase.auth.signInWithPassword({ email, password }));
  } catch {
    return loginError(new Error("network error"));
  }
  if (error || !data.user) return loginError(error);

  try {
    const { data: profile } = await supabase.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
    if (!profile) {
      const displayName = String(data.user.user_metadata?.display_name ?? "").trim();
      await supabase.from("profiles").insert({ id: data.user.id, display_name: displayName });
    }
  } catch {
    // A transient profile read must not expose provider details or credentials.
  }

  redirect("/dashboard");
}

export async function resendConfirmationAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const inputError = validateEmail(email);
  if (inputError) return { status: "error", message: inputError.message, fieldError: inputError };

  try {
    const supabase = await createClient();
    if (!supabase) return { status: "error", message: "Email confirmation isn’t available right now. Please try again later." };
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: getEmailRedirectUrl() } });
    if (error) {
      if (isRateLimit(error)) return { status: "error", message: "We’ve sent too many confirmation emails recently. Please wait a few minutes before trying again." };
      if (isNetworkOrServiceError(error)) return { status: "error", message: "We couldn’t reach the email service. Check your connection and try again shortly." };
      return { status: "error", message: "We couldn’t send a confirmation email. Check the address and try again later." };
    }
    return { status: "success", message: "If this address has an unconfirmed account, a new confirmation email is on its way." };
  } catch {
    return { status: "error", message: "We couldn’t reach the email service. Check your connection and try again shortly." };
  }
}

export async function signOutAction() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/login");
}

