import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GET } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

describe("email confirmation callback", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns expired or already-used confirmation codes to the safe resend flow", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { exchangeCodeForSession: vi.fn().mockResolvedValue({ error: { code: "otp_expired", message: "token not found" } }) },
    } as never);

    const response = await GET(new NextRequest("https://flint.test/auth/callback?code=one-time-code"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://flint.test/login?error=verification");
  });
});
