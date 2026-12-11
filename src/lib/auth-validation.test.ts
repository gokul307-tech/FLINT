import { describe, expect, it } from "vitest";
import { validateDisplayName, validateEmail, validatePassword } from "./auth-validation";

describe("authentication input validation", () => {
  it("accepts a normal email and rejects missing or malformed addresses", () => {
    expect(validateEmail("person@example.com")).toBeNull();
    expect(validateEmail(" ")?.field).toBe("email");
    expect(validateEmail("not-an-email")?.message).toContain("valid email");
  });

  it("requires a 10 to 72 character password with mixed case and a number", () => {
    expect(validatePassword("GoodPassword7")).toBeNull();
    expect(validatePassword("short7A")?.field).toBe("password");
    expect(validatePassword("alllowercase7")?.message).toContain("uppercase");
    expect(validatePassword("ALLUPPERCASE7")?.message).toContain("lowercase");
    expect(validatePassword("NoNumberPass")).not.toBeNull();
    expect(validatePassword("aA1".repeat(25))?.message).toContain("72");
  });

  it("requires a trimmed display name within its limit", () => {
    expect(validateDisplayName(" Alex ")).toBeNull();
    expect(validateDisplayName(" ")?.field).toBe("displayName");
    expect(validateDisplayName("x".repeat(81))?.message).toContain("80");
  });
});
