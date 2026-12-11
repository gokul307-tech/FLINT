import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { resendConfirmationAction, signInAction, signOutAction, signUpAction } from "./auth-actions";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => { throw new Error(`NEXT_REDIRECT:${path}`); },
}));

function makeForm(fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

function fakeSupabase(options: { signUp?: unknown; signIn?: unknown; resend?: unknown; claims?: unknown; replies?: Record<string, unknown> } = {}) {
  const operations: { table: string; operation: string; payload?: unknown; filters: Array<[string, unknown]> }[] = [];
  const replies = options.replies ?? {};
  const client = {
    auth: {
      getClaims: vi.fn().mockResolvedValue(options.claims ?? { data: { claims: { sub: "user-a" } }, error: null }),
      signUp: vi.fn().mockResolvedValue(options.signUp ?? { data: { user: { id: "user-a" }, session: null }, error: null }),
      signInWithPassword: vi.fn().mockResolvedValue(options.signIn ?? { data: { user: { id: "user-a", email: "alex@example.com", user_metadata: { display_name: "Alex" } } }, error: null }),
      resend: vi.fn().mockResolvedValue(options.resend ?? { data: {}, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    from(table: string) {
      const current = { table, operation: "select", filters: [] as Array<[string, unknown]> };
      const chain: Record<string, unknown> = {};
      const record = (name: string) => (payload?: unknown) => {
        current.operation = name;
        current.filters = [];
        operations.push(current);
        if (payload !== undefined) (current as { payload?: unknown }).payload = payload;
        return chain;
      };
      chain.select = () => chain;
      chain.insert = record("insert");
      chain.upsert = record("upsert");
      chain.update = record("update");
      chain.delete = record("delete");
      chain.eq = (column: string, value: unknown) => { current.filters.push([column, value]); return chain; };
      chain.is = (column: string, value: unknown) => { current.filters.push([column, value]); return chain; };
      chain.lte = (column: string, value: unknown) => { current.filters.push([column, value]); return chain; };
      chain.in = (column: string, value: unknown) => { current.filters.push([column, value]); return chain; };
      chain.order = () => chain;
      chain.limit = () => chain;
      const result = () => Promise.resolve(replies[`${table}:${current.operation}`] ?? { data: null, error: null });
      chain.single = result;
      chain.maybeSingle = result;
      chain.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => result().then(resolve, reject);
      return chain;
    },
  };
  return { client, operations };
}

describe("authentication server actions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("validates signup before contacting Supabase", async () => {
    const fake = fakeSupabase();
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await signUpAction({ status: "idle", message: "" }, makeForm({ displayName: "Alex", email: "alex@example.com", password: "bad", passwordConfirmation: "bad" }));
    expect(result.status).toBe("error");
    expect(fake.client.auth.signUp).not.toHaveBeenCalled();
  });

  it("rejects malformed signup email locally without contacting Supabase", async () => {
    const fake = fakeSupabase();
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await signUpAction({ status: "idle", message: "" }, makeForm({ displayName: "Alex", email: "not-an-email", password: "GoodPassword7", passwordConfirmation: "GoodPassword7" }));
    expect(result.message).toContain("valid email address");
    expect(fake.client.auth.signUp).not.toHaveBeenCalled();
  });

  it("creates a confirmed-email signup and returns clear confirmation feedback", async () => {
    const fake = fakeSupabase();
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await signUpAction({ status: "idle", message: "" }, makeForm({ displayName: "Alex", email: "alex@example.com", password: "GoodPassword7", passwordConfirmation: "GoodPassword7" }));
    expect(result).toMatchObject({ status: "success" });
    expect(fake.client.auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: "alex@example.com", options: expect.objectContaining({ data: { display_name: "Alex" }, emailRedirectTo: expect.stringContaining("/auth/callback") }) }));
  });

  it("maps signup rate limits and existing email errors to safe guidance", async () => {
    const limited = fakeSupabase({ signUp: { data: { user: null, session: null }, error: { status: 429, message: "email rate limit exceeded" } } });
    vi.mocked(createClient).mockResolvedValue(limited.client as never);
    const limitedResult = await signUpAction({ status: "idle", message: "" }, makeForm({ displayName: "Alex", email: "alex@example.com", password: "GoodPassword7", passwordConfirmation: "GoodPassword7" }));
    expect(limitedResult.message).toContain("too many confirmation emails");

    const existing = fakeSupabase({ signUp: { data: { user: null, session: null }, error: { code: "user_already_exists", message: "duplicate" } } });
    vi.mocked(createClient).mockResolvedValue(existing.client as never);
    const existingResult = await signUpAction({ status: "idle", message: "" }, makeForm({ displayName: "Alex", email: "alex@example.com", password: "GoodPassword7", passwordConfirmation: "GoodPassword7" }));
    expect(existingResult.message).toContain("already exists");
    expect(existingResult.message).not.toContain("duplicate");
  });

  it("offers a confirmation resend for unconfirmed login without revealing provider details", async () => {
    const fake = fakeSupabase({ signIn: { data: { user: null }, error: { code: "email_not_confirmed", message: "secret provider detail" } } });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await signInAction({ status: "idle", message: "" }, makeForm({ email: "alex@example.com", password: "GoodPassword7" }));
    expect(result).toMatchObject({ status: "error", canResendConfirmation: true });
    expect(result.message).toContain("confirm your email");
    expect(result.message).not.toContain("secret provider detail");
  });

  it("resends confirmation by signup type and returns non-enumerating feedback", async () => {
    const fake = fakeSupabase();
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await resendConfirmationAction({ status: "idle", message: "" }, makeForm({ email: "alex@example.com" }));
    expect(result).toMatchObject({ status: "success" });
    expect(result.message).toContain("If this address has an unconfirmed account");
    expect(fake.client.auth.resend).toHaveBeenCalledWith(expect.objectContaining({ type: "signup", email: "alex@example.com" }));
  });

  it("gives a safe cooldown message when confirmation email resending is rate limited", async () => {
    const fake = fakeSupabase({ resend: { data: {}, error: { status: 429, message: "email rate limit exceeded" } } });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await resendConfirmationAction({ status: "idle", message: "" }, makeForm({ email: "alex@example.com" }));
    expect(result.message).toContain("too many confirmation emails");
    expect(result.message).not.toContain("rate limit exceeded");
  });

  it("maps network failures to a friendly message without exposing internals", async () => {
    const fake = fakeSupabase();
    vi.mocked(createClient).mockRejectedValue(new Error("secret network host"));
    const result = await signInAction({ status: "idle", message: "" }, makeForm({ email: "alex@example.com", password: "GoodPassword7" }));
    expect(result.message).toContain("temporarily unavailable");
    expect(result.message).not.toContain("secret network host");
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
  });

  it("synchronizes a newly authenticated profile using the Auth user's own ID", async () => {
    const fake = fakeSupabase({
      signUp: { data: { user: { id: "user-a" }, session: { access_token: "test-session" } }, error: null },
      replies: { "profiles:upsert": { data: { id: "user-a" }, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    await expect(signUpAction({ status: "idle", message: "" }, makeForm({ displayName: "Alex", email: "alex@example.com", password: "GoodPassword7", passwordConfirmation: "GoodPassword7" }))).rejects.toThrow("NEXT_REDIRECT:/dashboard");
    expect(fake.operations.find((item) => item.table === "profiles" && item.operation === "upsert")?.payload).toMatchObject({ id: "user-a", display_name: "Alex" });
  });

  it("returns a generic invalid-credentials message and redirects after a successful login", async () => {
    const failed = fakeSupabase({ signIn: { data: { user: null }, error: new Error("secret detail") } });
    vi.mocked(createClient).mockResolvedValue(failed.client as never);
    const failedResult = await signInAction({ status: "idle", message: "" }, makeForm({ email: "alex@example.com", password: "WrongPassword7" }));
    expect(failedResult.message).toContain("Email or password is incorrect");
    expect(failedResult.message).not.toContain("secret detail");

    const success = fakeSupabase({ replies: { "profiles:select": { data: { id: "user-a" }, error: null } } });
    vi.mocked(createClient).mockResolvedValue(success.client as never);
    await expect(signInAction({ status: "idle", message: "" }, makeForm({ email: "alex@example.com", password: "GoodPassword7" }))).rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("creates a missing profile after login without accepting a client-supplied owner", async () => {
    const fake = fakeSupabase({ replies: { "profiles:select": { data: null, error: null }, "profiles:insert": { data: { id: "user-a" }, error: null } } });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    await expect(signInAction({ status: "idle", message: "" }, makeForm({ email: "alex@example.com", password: "GoodPassword7" }))).rejects.toThrow("NEXT_REDIRECT:/dashboard");
    expect(fake.operations.find((item) => item.table === "profiles" && item.operation === "insert")?.payload).toMatchObject({ id: "user-a", display_name: "Alex" });
  });

  it("terminates the session before redirecting on logout", async () => {
    const fake = fakeSupabase();
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(fake.client.auth.signOut).toHaveBeenCalledOnce();
  });
});
