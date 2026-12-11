import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

async function LoginContents(props: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await props.searchParams;
  return <AuthForm mode="login" allowResend={error === "verification"} initialError={error === "verification" ? "That confirmation link is invalid or expired. Request a new confirmation email below." : undefined} />;
}

export default function LoginPage(props: { searchParams: Promise<{ error?: string }> }) {
  return <Suspense fallback={<div className="auth-page" aria-label="Loading sign in"/>}><LoginContents searchParams={props.searchParams}/></Suspense>;
}
