// Shared harness for the S010a acceptance tests: database and Mailpit reset, and helpers that only use the
// spec's public interface (pages, /api/auth/*, the documented tables and the Mailpit HTTP API).
import { expect, request as playwrightRequest, test as base } from "@playwright/test";
import type { APIRequestContext, APIResponse, Cookie, Page } from "@playwright/test";
import pg from "pg";

export const APP_URL = "http://localhost:3100";
export const SHORT_TTL_URL = process.env.FLIMSY_TEST_SHORT_TTL_URL ?? "http://localhost:3101";
export const NO_SMTP_URL = process.env.FLIMSY_TEST_NO_SMTP_URL ?? "http://localhost:3102";
export const NO_SMTP_LOG = process.env.FLIMSY_TEST_NO_SMTP_LOG ?? "tests/.server-logs/no-smtp.log";
const DATABASE_URL = process.env.DATABASE_URL ?? "postgres://flimsy:flimsy-dev@localhost:5432/flimsy";
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

export const PASSWORD = "correct horse battery";
export const ADA = "ada@example.org";
export const UNV = "unv@example.org";
export const DAY_MS = 24 * 60 * 60 * 1000;

export const TEXT = {
  checkEmail: "Check your email",
  tooShort: "Use at least 12 characters.",
  tooLong: "Use at most 128 characters.",
  invalidEmail: "Enter a valid email address.",
  duplicateEmail: "An account with this email already exists.",
  verified: "Email verified",
  invalidLink: "This link is invalid or has expired",
  badCredentials: "Incorrect email or password.",
  unverified: "Verify your email before signing in. Check your inbox.",
  pending: "Waiting for approval",
};

let pool: pg.Pool | undefined;

export const query = async <Row extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<Row[]> => {
  pool ??= new pg.Pool({ connectionString: DATABASE_URL });
  return (await pool.query<Row>(sql, params)).rows;
};

const publicTables = async (): Promise<string[]> => {
  const rows = await query<{ tablename: string }>(
    "select tablename from pg_tables where schemaname = 'public' and tablename <> 'schema_migrations'",
  );
  return rows.map((row) => `"${row.tablename.replaceAll('"', '""')}"`);
};

const clearMail = async (): Promise<void> => {
  const response = await fetch(`${MAILPIT_URL}/api/v1/messages`, { method: "DELETE" });
  if (!response.ok) throw new Error(`Mailpit reset failed: ${response.status}`);
};

export const resetState = async (): Promise<void> => {
  const tables = await publicTables();
  if (tables.length > 0) await query(`truncate table ${tables.join(", ")} restart identity cascade`);
  await clearMail();
};

export const test = base.extend<{ cleanState: void }>({
  cleanState: [
    async ({}, use, testInfo) => {
      // `next dev` compiles each route on first use.
      testInfo.setTimeout(90_000);
      await resetState();
      await use();
    },
    { auto: true },
  ],
});

export { expect, clearMail };

// ---- database ----

export type UserRow = { id: string; email: string; name: string; email_verified: boolean; status: string };

export const usersByEmail = (email: string): Promise<UserRow[]> =>
  query<UserRow>('select * from "user" where lower(email) = lower($1)', [email]);

export const allUsers = (): Promise<UserRow[]> => query<UserRow>('select * from "user" order by email');

export const theUser = async (email: string): Promise<UserRow> => {
  const rows = await usersByEmail(email);
  expect(rows, `accounts for ${email}`).toHaveLength(1);
  return rows[0];
};

export const setStatus = async (email: string, status: string): Promise<void> => {
  await query('update "user" set status = $2 where email = $1', [email, status]);
};

export type SessionRow = { token: string; user_id: string; expires_at: Date };

export const sessionsFor = (email: string): Promise<SessionRow[]> =>
  query<SessionRow>(
    `select s.token, s.user_id, s.expires_at
     from session s
     join "user" u ON u.id = s.user_id

     where u.email = $1`,
    [email],
  );

export const theSession = async (email: string): Promise<SessionRow> => {
  const rows = await sessionsFor(email);
  expect(rows, `sessions for ${email}`).toHaveLength(1);
  return rows[0];
};

/** Rewrites a session so it looks as if it was issued (or last refreshed) `ageMs` ago and expires at `expiresAt`. */
export const ageSession = async (token: string, ageMs: number, expiresAt: Date): Promise<void> => {
  const issued = new Date(Date.now() - ageMs);
  await query("update session set created_at = $2, updated_at = $2, expires_at = $3 where token = $1", [
    token,
    issued,
    expiresAt,
  ]);
};

/** Every row of every table, as JSON text. */
export const dumpRows = async (): Promise<string> => {
  const rows: string[] = [];
  for (const table of await publicTables()) {
    const found = await query<{ row: string }>(`select to_jsonb(t)::text as row from ${table} t`);
    rows.push(...found.map((r) => r.row));
  }
  return rows.join("\n");
};

// ---- Mailpit ----

export type Mail = { id: string; subject: string; to: string[]; body: string };

type MailpitList = { messages: { ID: string; Subject: string; To: { Address: string }[] }[] };

export const allMail = async (): Promise<Mail[]> => {
  const list = (await (await fetch(`${MAILPIT_URL}/api/v1/messages?limit=200`)).json()) as MailpitList;
  return Promise.all(
    list.messages.map(async (message) => {
      const detail = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${message.ID}`)).json()) as {
        Text: string;
        HTML: string;
      };
      return {
        id: message.ID,
        subject: message.Subject,
        to: message.To.map((to) => to.Address.toLowerCase()),
        body: `${detail.Text}\n${detail.HTML}`,
      };
    }),
  );
};

export const mailTo = async (email: string): Promise<Mail[]> =>
  (await allMail()).filter((mail) => mail.to.includes(email.toLowerCase()));

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Gives a wrongly sent email time to arrive, then asserts the inbox is empty. */
export const expectNoMail = async (): Promise<void> => {
  await sleep(1500);
  expect(await allMail()).toHaveLength(0);
};

export const waitForMail = async (email: string): Promise<Mail> => {
  await expect.poll(async () => (await mailTo(email)).length, { message: `mail to ${email}` }).toBeGreaterThan(0);
  return (await mailTo(email))[0];
};

export const verificationLinks = (mail: Mail): string[] => {
  const urls = mail.body.replaceAll("&amp;", "&").match(/https?:\/\/[^\s"'<>()\]]+/g) ?? [];
  return [...new Set(urls.filter((url) => url.includes("/api/auth/verify-email?token=")))];
};

export const verificationLink = async (email: string): Promise<string> => {
  const links = verificationLinks(await waitForMail(email));
  expect(links, `verification links sent to ${email}`).toHaveLength(1);
  return links[0];
};

// ---- HTTP API ----

/** A request context with no cookies of its own. */
export const withAnonymous = async <T>(run: (api: APIRequestContext) => Promise<T>): Promise<T> => {
  const api = await playwrightRequest.newContext({ baseURL: APP_URL });
  try {
    return await run(api);
  } finally {
    await api.dispose();
  }
};

export const origin = (url: string): Record<string, string> => ({ Origin: new URL(url).origin });

export const apiSignUp = (
  api: APIRequestContext,
  data: Record<string, unknown>,
  server: string = APP_URL,
): Promise<APIResponse> =>
  api.post(`${server}/api/auth/sign-up/email`, {
    data: { name: "Ada Chem", password: PASSWORD, ...data },
    headers: origin(server),
  });

export const apiSignIn = (api: APIRequestContext, email: string, password: string = PASSWORD): Promise<APIResponse> =>
  api.post(`${APP_URL}/api/auth/sign-in/email`, { data: { email, password }, headers: origin(APP_URL) });

export const signUpOk = async (email: string, password: string = PASSWORD): Promise<void> => {
  await withAnonymous(async (api) => {
    const response = await apiSignUp(api, { email, password });
    expect(response.status(), `sign-up of ${email}: ${await response.text()}`).toBe(200);
  });
};

export const openLink = async (link: string): Promise<APIResponse> =>
  withAnonymous(async (api) => {
    const response = await api.get(link, { maxRedirects: 0 });
    await response.body();
    return response;
  });

/** Path and query of a redirect's Location header. */
export const locationOf = (response: APIResponse): string => {
  const location = response.headers()["location"];
  if (!location) return `(no Location header, status ${response.status()})`;
  const url = new URL(location, response.url());
  return `${url.pathname}${url.search}`;
};

export const verify = async (email: string): Promise<void> => {
  const response = await openLink(await verificationLink(email));
  expect(response.status()).toBe(302);
  expect(locationOf(response)).toBe("/verify-email?status=verified");
};

/** Signs up, follows the emailed link and empties the inbox. The account stays `pending`. */
export const createVerified = async (email: string = ADA, password: string = PASSWORD): Promise<void> => {
  await signUpOk(email, password);
  await verify(email);
  await clearMail();
};

// ---- cookies ----

export const cookieHeader = (cookie: Cookie): Record<string, string> => ({ Cookie: `${cookie.name}=${cookie.value}` });

export const getSession = async (headers: Record<string, string>): Promise<unknown> =>
  withAnonymous(async (api) => {
    const response = await api.get("/api/auth/get-session", { headers });
    expect(response.status()).toBe(200);
    const body = await response.text();
    return body === "" ? null : (JSON.parse(body) as unknown);
  });

/** The session cookie is whichever cookie, sent on its own, identifies a session. Its name is not in the spec. */
export const sessionCookie = async (page: Page): Promise<Cookie> => {
  for (const cookie of await page.context().cookies()) {
    if (await getSession(cookieHeader(cookie))) return cookie;
  }
  throw new Error("no cookie in the browser context identifies a session");
};

export const expectNoSessionCookie = async (page: Page): Promise<void> => {
  const cookies = await page.context().cookies();
  expect(cookies.filter((cookie) => /session/i.test(cookie.name) && cookie.value !== "")).toEqual([]);
  if (cookies.length > 0) {
    const header = cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
    expect(await getSession({ Cookie: header })).toBeNull();
  }
};

/** Signs a verified account in through the API, sharing the page's cookie jar, and returns the session cookie. */
export const signInAs = async (page: Page, email: string = ADA): Promise<Cookie> => {
  const response = await apiSignIn(page.request, email);
  expect(response.status(), await response.text()).toBe(200);
  return sessionCookie(page);
};

// ---- pages ----

export const pathOf = (page: Page): string => {
  const url = new URL(page.url());
  return `${url.pathname}${url.search}`;
};

export const gotoForm = async (page: Page, url: string): Promise<void> => {
  await page.goto(url);
  // Wait for hydration before typing into the form.
  await page.waitForLoadState("networkidle");
};

export const submitSignUp = async (
  page: Page,
  fields: { name?: string; email: string; password?: string },
  server: string = APP_URL,
): Promise<void> => {
  await gotoForm(page, `${server}/sign-up`);
  await page.getByLabel("Name", { exact: true }).fill(fields.name ?? "Ada Chem");
  await page.getByLabel("Email", { exact: true }).fill(fields.email);
  await page.getByLabel("Password", { exact: true }).fill(fields.password ?? PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
};

export const submitSignIn = async (page: Page, email: string, password: string = PASSWORD): Promise<void> => {
  await gotoForm(page, "/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

export const expectHeading = async (page: Page, name: string): Promise<void> => {
  await expect(page.getByRole("heading", { name })).toBeVisible();
};

/** The form stays where it is and shows the message. */
export const expectFormError = async (page: Page, path: string, message: string): Promise<void> => {
  await expect(page.getByText(message)).toBeVisible();
  expect(pathOf(page)).toBe(path);
};

export const expectRedirect = async (
  api: APIRequestContext,
  path: string,
  to: string,
  headers: Record<string, string> = {},
): Promise<APIResponse> => {
  const response = await api.get(path, { maxRedirects: 0, headers });
  expect(response.status(), `status of GET ${path}`).toBe(307);
  expect(locationOf(response), `redirect target of GET ${path}`).toBe(to);
  return response;
};
