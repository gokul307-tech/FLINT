import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function RedirectSignedIn({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) redirect("/dashboard");
  }
  return children;
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="auth-page" aria-label="Loading sign in"/>}><RedirectSignedIn>{children}</RedirectSignedIn></Suspense>;
}
