import { describe, expect, it } from "vitest";
import { safeNextPath } from "./auth-redirect";

describe("confirmation redirect validation", () => {
  it("allows safe app-relative destinations", () => {
    expect(safeNextPath("/dashboard?tab=habits")).toBe("/dashboard?tab=habits");
  });

  it("rejects external and malformed redirect targets", () => {
    expect(safeNextPath("https://example.com")).toBe("/dashboard");
    expect(safeNextPath("//example.com")).toBe("/dashboard");
    expect(safeNextPath("/\\example.com")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
  });
});
