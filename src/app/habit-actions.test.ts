import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { adjustMeasurementAction, deleteHabitAction, saveHabitAction, setHabitArchivedAction, setMeasurementAction, toggleCompletionAction } from "./habit-actions";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const habitId = "11111111-1111-4111-8111-111111111111";

function form(fields: Record<string, string | string[]>) {
  const result = new FormData();
  for (const [key, value] of Object.entries(fields)) for (const item of Array.isArray(value) ? value : [value]) result.append(key, item);
  return result;
}

function fakeSupabase(replies: Record<string, unknown> = {}, claims: unknown = { data: { claims: { sub: "user-a" } }, error: null }) {
  const operations: { table: string; operation: string; payload?: unknown; filters: Array<[string, unknown]> }[] = [];
  const client = {
    auth: { getClaims: vi.fn().mockResolvedValue(claims) },
    from(table: string) {
      const current = { table, operation: "select", filters: [] as Array<[string, unknown]>, payload: undefined as unknown };
      const chain: Record<string, unknown> = {};
      const record = (operation: string) => (payload?: unknown) => {
        current.operation = operation;
        current.filters = [];
        current.payload = payload;
        operations.push(current);
        return chain;
      };
      chain.select = () => chain;
      chain.insert = record("insert");
      chain.upsert = record("upsert");
      chain.update = record("update");
      chain.delete = record("delete");
      for (const method of ["eq", "is", "lte", "in", "order", "limit"]) {
        chain[method] = (...args: unknown[]) => {
          if (["eq", "is", "lte", "in"].includes(method)) current.filters.push([String(args[0]), args[1]]);
          return chain;
        };
      }
      const resolve = () => Promise.resolve(replies[`${table}:${current.operation}`] ?? { data: null, error: null });
      chain.single = resolve;
      chain.maybeSingle = resolve;
      chain.then = (yes: (value: unknown) => unknown, no: (reason: unknown) => unknown) => resolve().then(yes, no);
      return chain;
    },
  };
  return { client, operations };
}

const idle = { status: "idle" as const, message: "" };

describe("habit server actions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a habit using the verified session owner for category and habit writes", async () => {
    const fake = fakeSupabase({ "categories:upsert": { data: { id: "category-a" }, error: null }, "habits:insert": { data: { id: habitId }, error: null } });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await saveHabitAction(idle, form({ name: "Read", category: "Learning", trackingType: "simple_daily" }));
    expect(result.status).toBe("success");
    expect(fake.operations.find((item) => item.table === "categories" && item.operation === "upsert")?.payload).toMatchObject({ user_id: "user-a" });
    expect(fake.operations.find((item) => item.table === "habits" && item.operation === "insert")?.payload).toMatchObject({ user_id: "user-a", tracking_type: "simple_daily" });
  });

  it("updates only the owned habit and keeps schedule rows for flexible tracking", async () => {
    const fake = fakeSupabase({
      "categories:upsert": { data: { id: "category-a" }, error: null },
      "habits:update": { data: { id: habitId }, error: null },
      "profiles:select": { data: { timezone: "Asia/Kolkata" }, error: null },
      "habit_schedules:select": { data: null, error: null },
      "habit_schedules:insert": { data: { id: "schedule-a" }, error: null },
    });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await saveHabitAction(idle, form({ habitId, name: "Run", category: "Fitness", trackingType: "flexible_schedule", weekdays: ["1", "3", "5"] }));
    expect(result.status).toBe("success");
    const update = fake.operations.find((item) => item.table === "habits" && item.operation === "update");
    expect(update?.filters).toContainEqual(["user_id", "user-a"]);
    expect(fake.operations.find((item) => item.table === "habit_schedules" && item.operation === "insert")?.payload).toMatchObject({ user_id: "user-a", weekdays: [1, 3, 5] });
  });

  it("rejects requests without a verified claim before data writes", async () => {
    const fake = fakeSupabase({}, { data: { claims: null }, error: new Error("no session") });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    const result = await saveHabitAction(idle, form({ name: "Read", category: "Learning", trackingType: "simple_daily" }));
    expect(result.status).toBe("error");
    expect(fake.operations).toHaveLength(0);
  });

  it("scopes delete and archive mutations to the verified owner", async () => {
    const fake = fakeSupabase();
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    expect(await deleteHabitAction(habitId)).toEqual({ error: null });
    expect(await setHabitArchivedAction(habitId, true)).toEqual({ error: null });
    for (const operation of fake.operations.filter((item) => item.table === "habits")) {
      expect(operation.filters).toContainEqual(["id", habitId]);
      expect(operation.filters).toContainEqual(["user_id", "user-a"]);
    }
  });

  it("saves completion rows with the authenticated owner", async () => {
    const fake = fakeSupabase({ "profiles:select": { data: { timezone: "Asia/Kolkata" }, error: null } });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    expect(await toggleCompletionAction(habitId, true)).toEqual({ error: null });
    expect(fake.operations.find((item) => item.table === "habit_completions" && item.operation === "upsert")?.payload).toMatchObject({ habit_id: habitId, user_id: "user-a", is_complete: true });
  });

  it("clamps measurable progress at zero and at the configured target", async () => {
    const replies = {
      "habits:select": { data: { id: habitId, target_value: 2, target_unit: "L", tracking_type: "measurable_target" }, error: null },
      "profiles:select": { data: { timezone: "Asia/Kolkata" }, error: null },
      "habit_measurements:select": { data: { value: 1.8 }, error: null },
    };
    const fake = fakeSupabase(replies);
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    await adjustMeasurementAction(habitId, 0.5);
    expect(fake.operations.find((item) => item.table === "habit_measurements" && item.operation === "insert")?.payload).toMatchObject({ value: 2, user_id: "user-a" });

    fake.operations.length = 0;
    const atZero = fakeSupabase({ ...replies, "habit_measurements:select": { data: { value: 0.2 }, error: null } });
    vi.mocked(createClient).mockResolvedValue(atZero.client as never);
    await adjustMeasurementAction(habitId, -1);
    expect(atZero.operations.find((item) => item.table === "habit_measurements" && item.operation === "insert")?.payload).toMatchObject({ value: 0 });
  });

  it("records manual partial progress as an owner-scoped dated measurement", async () => {
    const fake = fakeSupabase({ "habits:select": { data: { id: habitId, target_value: 2, target_unit: "L", tracking_type: "measurable_target" }, error: null }, "profiles:select": { data: { timezone: "Asia/Kolkata" }, error: null } });
    vi.mocked(createClient).mockResolvedValue(fake.client as never);
    expect(await setMeasurementAction(habitId, 1.25)).toEqual({ error: null });
    expect(fake.operations.find((item) => item.table === "habit_measurements" && item.operation === "insert")?.payload).toMatchObject({ habit_id: habitId, user_id: "user-a", value: 1.25, unit: "L" });
  });
});
