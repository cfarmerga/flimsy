import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  ADA,
  NO_SMTP_LOG,
  NO_SMTP_URL,
  PASSWORD,
  TEXT,
  apiSignUp,
  expect,
  expectHeading,
  resetState,
  submitSignUp,
  test,
  theUser,
  withAnonymous,
} from "../fixtures/s010a";

const logFile = path.resolve(process.cwd(), NO_SMTP_LOG);

const readLog = (): string => (existsSync(logFile) ? readFileSync(logFile, "utf8") : "");

/** The response body without the values that differ between any two sign-ups. */
const stable = (body: unknown): unknown =>
  JSON.parse(
    JSON.stringify(body, (key, value: unknown) =>
      ["id", "createdAt", "updatedAt"].includes(key) ? `<${key}>` : value,
    ),
  );

test("S010a-AC30 sign-up succeeds and logs the failure when SMTP is unreachable", async ({ page }) => {
  const signUp = (server?: string): Promise<{ status: number; body: unknown }> =>
    withAnonymous(async (api) => {
      const response = await apiSignUp(api, { email: ADA }, server);
      return { status: response.status(), body: await response.json() };
    });

  const working = await signUp();
  expect(working.status).toBe(200);
  await resetState();

  const logStart = readLog().length;
  const failing = await signUp(NO_SMTP_URL);
  expect(failing.status).toBe(200);
  expect(stable(failing.body)).toEqual(stable(working.body));
  expect((await theUser(ADA)).status).toBe("pending");

  await expect
    .poll(() => readLog().slice(logStart), { message: `send failure in ${logFile}` })
    .toMatch(/fail|error|ECONNREFUSED|ETIMEDOUT/i);

  await resetState();
  await submitSignUp(page, { email: ADA }, NO_SMTP_URL);
  await expect(page).toHaveURL(`${NO_SMTP_URL}/check-email`);
  await expectHeading(page, TEXT.checkEmail);
  expect((await theUser(ADA)).status).toBe("pending");

  expect(readLog().slice(logStart)).not.toContain(PASSWORD);
});
