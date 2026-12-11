import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function RequireVerifiedSession({ children }: { children: ReactNode }) {
  // getClaims validates token expiry against the current time. Protected
  // session checks are request-specific, so keep them out of prerendering.
  await io();
  const supabase = await createClient();
  if (!supabase) return children;
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  return children;
}

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="app-shell" aria-label="Loading your workspace"/>}><RequireVerifiedSession>{children}</RequireVerifiedSession></Suspense>;
}
