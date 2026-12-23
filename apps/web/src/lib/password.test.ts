// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("accepts only the exact password, with no Unicode normalization", async () => {
    const composed = "p\u00e4ssword-long";
    const hash = await hashPassword(composed);
    expect(await verifyPassword({ hash, password: composed })).toBe(true);
    expect(await verifyPassword({ hash, password: composed.normalize("NFD") })).toBe(false);
    expect(await verifyPassword({ hash, password: `${composed} ` })).toBe(false);
  });
});
