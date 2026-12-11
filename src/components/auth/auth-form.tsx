"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { resendConfirmationAction, signInAction, signUpAction } from "@/app/auth-actions";
import { emptyAuthState } from "@/lib/auth-types";

export function AuthForm({ mode, initialError, allowResend = false }: { mode: "login" | "signup"; initialError?: string; allowResend?: boolean }) {
  const action = mode === "login" ? signInAction : signUpAction;
  const [state, formAction, pending] = useActionState(action, emptyAuthState);
  const isSignup = mode === "signup";
  const message = state.message || initialError || "";
  const isSuccess = state.status === "success";
  const [email, setEmail] = useState("");
  const [resendState, resendFormAction, resendPending] = useActionState(resendConfirmationAction, emptyAuthState);
  const [cooldown, setCooldown] = useState(0);
  const hasCooldown = cooldown > 0;
  const canResend = mode === "login" && (allowResend || state.canResendConfirmation);

  useEffect(() => {
    if (!hasCooldown) return;
    const timer = window.setInterval(() => setCooldown((remaining) => {
      if (remaining <= 1) {
        window.clearInterval(timer);
        return 0;
      }
      return remaining - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [hasCooldown]);

  function preventRepeatedSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (pending) event.preventDefault();
  }

  function startResendCooldown(event: React.FormEvent<HTMLFormElement>) {
    if (resendPending || cooldown > 0 || !email.trim()) {
      event.preventDefault();
      return;
    }
    setCooldown(60);
  }

  return (
    <main className="auth-page">
      <Link className="auth-brand" href="/" aria-label="FLINT home"><span className="brand-mark">f</span><span>flint<span className="brand-period">.</span></span></Link>
      <section className="auth-card">
        <div className="section-kicker">YOUR NEXT CHAPTER</div>
        <h1>{isSignup ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-intro">{isSignup ? "A more consistent you starts with one small step." : "Pick up where you left off and keep your momentum."}</p>
        <form action={formAction} onSubmit={preventRepeatedSubmit} className="auth-fields">
          {isSignup && <label className="auth-label">Display name<input name="displayName" type="text" autoComplete="name" maxLength={80} placeholder="Your name" required /></label>}
          <label className="auth-label">Email address<input name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label className="auth-label">Password<input name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} minLength={isSignup ? 10 : undefined} maxLength={72} placeholder={isSignup ? "At least 10 characters" : "Your password"} required /></label>
          {isSignup && <label className="auth-label">Confirm password<input name="passwordConfirmation" type="password" autoComplete="new-password" minLength={10} maxLength={72} placeholder="Type your password again" required /></label>}
          {message && <p className={`auth-message ${isSuccess ? "success" : "error"}`} role={isSuccess ? "status" : "alert"}>{message}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={pending}>{pending ? <><span className="spinner"/> {isSignup ? "Creating account…" : "Signing in…"}</> : isSignup ? "Create account" : "Sign in"}</button>
        </form>
        {canResend && <form action={resendFormAction} onSubmit={startResendCooldown} className="auth-resend-form">
          <input type="hidden" name="email" value={email} />
          {resendState.message && <p className={`auth-message ${resendState.status === "success" ? "success" : "error"}`} role={resendState.status === "success" ? "status" : "alert"}>{resendState.message}</p>}
          <button className="secondary-button auth-resend" type="submit" disabled={resendPending || cooldown > 0 || !email.trim()}>
            {resendPending ? "Sending…" : cooldown > 0 ? `Try again in ${cooldown}s` : "Resend confirmation email"}
          </button>
        </form>}
        <p className="auth-switch">{isSignup ? "Already have an account?" : "New to FLINT?"} <Link href={isSignup ? "/login" : "/signup"}>{isSignup ? "Sign in" : "Create an account"}</Link></p>
        {isSignup && <p className="auth-password-note">Use at least 10 characters with uppercase, lowercase and a number.</p>}
      </section>
      <p className="auth-footer">Build consistency. Track progress. Become better.</p>
    </main>
  );
}
