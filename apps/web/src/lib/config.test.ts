// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readConfig } from "./config";
import { formatLifetime } from "./mail";

describe("readConfig", () => {
  it("has development defaults", () => {
    expect(readConfig({})).toMatchObject({ baseUrl: "http://localhost:3000", verifyTtlSeconds: 86_400 });
  });

  it("requires the URL, secret and database in production", () => {
    const env = { NODE_ENV: "production", BETTER_AUTH_URL: "https://flimsy.example.org", DATABASE_URL: "postgres://x" };
    expect(() => readConfig(env)).toThrow("BETTER_AUTH_SECRET");
    expect(readConfig({ ...env, BETTER_AUTH_SECRET: "s" }).baseUrl).toBe("https://flimsy.example.org");
  });

  it("rejects a lifetime that is not a positive whole number", () => {
    expect(() => readConfig({ FLIMSY_VERIFY_TTL_SECONDS: "1h" })).toThrow();
  });
});

describe("formatLifetime", () => {
  it("uses the largest exact unit", () => {
    expect(formatLifetime(86_400)).toBe("24 hours");
    expect(formatLifetime(60)).toBe("1 minute");
    expect(formatLifetime(2)).toBe("2 seconds");
  });
});
