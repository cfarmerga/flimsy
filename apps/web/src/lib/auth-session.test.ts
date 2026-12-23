// @vitest-environment node
// Runs the real Better Auth configuration and route handlers, with its tables in memory instead of Postgres.
import { memoryAdapter } from "better-auth/adapters/memory";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { handleAuth } from "./auth-routes";
import { hashPassword } from "./password";

const tables = vi.hoisted(() => ({
  user: [] as Record<string, unknown>[],
  session: [] as Record<string, unknown>[],
  account: [] as Record<string, unknown>[],
  verification: [] as Record<string, unknown>[],
}));

vi.mock("better-auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("better-auth")>();
  return {
    ...actual,
    betterAuth: (options: Parameters<typeof actual.betterAuth>[0]) =>
      actual.betterAuth({ ...options, database: memoryAdapter(tables) }),
  };
});
vi.mock("./db", () => ({ getDb: () => undefined }));

const EMAIL = "ada@example.org";
const PASSWORD = "correct horse battery";

const signIn = (email: string, password: string): Promise<Response> =>
  handleAuth(
    new Request("http://localhost:3000/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ email, password }),
    }),
  );

beforeAll(async () => {
  const now = new Date();
  const timestamps = { created_at: now, updated_at: now };
  tables.user.push({ id: "u1", name: "Ada", email: EMAIL, email_verified: true, status: "pending", ...timestamps });
  tables.account.push({
    id: "a1",
    user_id: "u1",
    account_id: "u1",
    provider_id: "credential",
    password: await hashPassword(PASSWORD),
    ...timestamps,
  });
});

describe("sign-in", () => {
  it("answers a too-long password like any wrong password, for known and unknown emails", async () => {
    const wrong = await signIn(EMAIL, "wrong password here");
    const expected = await wrong.text();
    expect(wrong.status).toBe(401);
    expect(JSON.parse(expected).code).toBe("INVALID_EMAIL_OR_PASSWORD");

    for (const email of [EMAIL, "nobody@example.org"]) {
      for (const password of ["a".repeat(129), "a".repeat(257), "🧪".repeat(129), "a".repeat(10_000)]) {
        const response = await signIn(email, password);
        expect(response.status, `${email}, ${password.length} units`).toBe(401);
        expect(await response.text()).toBe(expected);
      }
    }
  });
});

describe("sign-in response", () => {
  it("sets the session cookie but keeps the token out of the body", async () => {
    const response = await signIn(EMAIL, PASSWORD);

    expect(response.status).toBe(200);
    const token = tables.session.at(-1)?.token as string;
    expect(response.headers.getSetCookie()[0]).toContain(token);
    const text = await response.text();
    expect(JSON.parse(text)).not.toHaveProperty("token");
    expect(JSON.parse(text).user).toMatchObject({ email: EMAIL });
    expect(text).not.toContain(token);
  });
});

describe("get-session", () => {
  it("returns the session, expiry, user and status but not the session token", async () => {
    const signedIn = await signIn(EMAIL, PASSWORD);
    expect(signedIn.status).toBe(200);
    const cookie = signedIn.headers.getSetCookie()[0].split(";")[0];

    const response = await handleAuth(new Request("http://localhost:3000/api/auth/get-session", { headers: { cookie } }));

    const text = await response.text();
    const body = JSON.parse(text);
    expect(body.session.userId).toBe("u1");
    expect(body.session.expiresAt).toBeDefined();
    expect(body.user).toMatchObject({ email: EMAIL, status: "pending" });
    expect(body.session).not.toHaveProperty("token");
    expect(text).not.toContain(tables.session.at(-1)?.token);
  });
});
