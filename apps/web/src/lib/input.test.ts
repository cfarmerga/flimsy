// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseSignIn, parseSignUp } from "./input";

const valid = { name: "Ada", email: "ada@example.org", password: "correct horse battery" };

describe("parseSignUp", () => {
  it("normalizes name and email, leaves the password alone and drops other fields", () => {
    const input = { ...valid, name: "  Ada ", email: " ADA@Example.org ", password: "  spaced out  ", status: "active" };
    expect(parseSignUp(input)).toEqual({
      ok: true,
      body: { name: "Ada", email: "ada@example.org", password: "  spaced out  " },
    });
  });

  it("limits the name to 100 code points", () => {
    expect(parseSignUp({ ...valid, name: "🧪".repeat(100) }).ok).toBe(true);
    expect(parseSignUp({ ...valid, name: "a".repeat(101) })).toMatchObject({ code: "INVALID_NAME" });
  });

  it("counts the password in code points", () => {
    expect(parseSignUp({ ...valid, password: "🧪".repeat(128) }).ok).toBe(true);
    expect(parseSignUp({ ...valid, password: "🧪".repeat(11) })).toMatchObject({ code: "PASSWORD_TOO_SHORT" });
  });

  it("refuses bodies that are not objects", () => {
    expect(parseSignUp(null).ok).toBe(false);
    expect(parseSignIn("ada@example.org").ok).toBe(false);
  });
});
