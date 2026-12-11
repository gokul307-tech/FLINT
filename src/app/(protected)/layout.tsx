import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function RequireVerifiedSession({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  if (!supabase) return children;
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  return children;
}

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="app-shell" aria-label="Loading your workspace"/>}><RequireVerifiedSession>{children}</RequireVerifiedSession></Suspense>;
}
