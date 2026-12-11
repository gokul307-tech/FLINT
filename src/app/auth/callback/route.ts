import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth-redirect";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = safeNextPath(requestUrl.searchParams.get("next"));
  const supabase = await createClient();

  if (!code || !supabase) {
    return NextResponse.redirect(new URL("/login?error=verification", requestUrl.origin));
  }

  try {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/login?error=verification", requestUrl.origin));
    return NextResponse.redirect(new URL(next, requestUrl.origin));
  } catch {
    // Auth codes are single-use. A timeout may consume one before the browser
    // receives the response, so guide the user through a safe resend flow.
    return NextResponse.redirect(new URL("/login?error=verification", requestUrl.origin));
  }
}
