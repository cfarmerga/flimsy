import {
  ADA,
  DAY_MS,
  TEXT,
  UNV,
  apiSignIn,
  clearMail,
  createVerified,
  expect,
  expectFormError,
  expectHeading,
  expectNoMail,
  expectNoSessionCookie,
  expectRedirect,
  gotoForm,
  sessionCookie,
  setStatus,
  signInAs,
  signUpOk,
  submitSignIn,
  test,
  theSession,
  waitForMail,
  withAnonymous,
} from "../fixtures/s010a";

test("S010a-AC15 a verified pending user signs in to the waiting page with a 7-day session", async ({ page }) => {
  await createVerified(ADA);
  const signedInAt = Date.now();

  await submitSignIn(page, ADA);

  await expect.poll(() => new URL(page.url()).pathname).toBe("/pending");
  await expectHeading(page, TEXT.pending);
  const cookie = await sessionCookie(page);
  expect(cookie.httpOnly).toBe(true);
  expect(cookie.sameSite).toBe("Lax");
  expect(cookie.path).toBe("/");
  const session = await theSession(ADA);
  expect(Math.abs(session.expires_at.getTime() - (signedInAt + 7 * DAY_MS))).toBeLessThan(60_000);
});

test("S010a-AC16 an unverified account cannot sign in", async ({ page, request }) => {
  await signUpOk(UNV);
  await waitForMail(UNV);
  await clearMail();

  const response = await apiSignIn(request, UNV);
  expect(response.status()).toBe(403);
  expect((await response.json()).code).toBe("EMAIL_NOT_VERIFIED");

  await submitSignIn(page, UNV);
  await expectFormError(page, "/sign-in", TEXT.unverified);
  await expectNoSessionCookie(page);
  await expectNoMail();
});

test("S010a-AC17 wrong password and unknown email are indistinguishable", async ({ page }) => {
  await createVerified(ADA);
  await signUpOk(UNV);
  const attempts = [
    { email: ADA, password: "wrong password here" },
    { email: UNV, password: "wrong password here" },
    { email: "nobody@example.org", password: "correct horse battery" },
  ];

  const bodies: string[] = [];
  for (const { email, password } of attempts) {
    await withAnonymous(async (api) => {
      const response = await apiSignIn(api, email, password);
      expect(response.status(), `API sign-in of ${email}`).toBe(401);
      expect((await response.json()).code).toBe("INVALID_EMAIL_OR_PASSWORD");
      bodies.push(await response.text());
    });
    await submitSignIn(page, email, password);
    await expectFormError(page, "/sign-in", TEXT.badCredentials);
    await expectNoSessionCookie(page);
  }
  expect(new Set(bodies).size).toBe(1);
});

test("S010a-AC18 there is no password reset link, page or endpoint", async ({ page, request }) => {
  await createVerified(ADA);

  await gotoForm(page, "/sign-in");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText(/forgot|reset/i)).toHaveCount(0);

  const missingPages = ["/forgot-password", "/reset-password"];
  for (const path of missingPages) {
    await expectRedirect(request, path, "/sign-in");
  }

  for (const route of ["request-password-reset", "forget-password", "reset-password"]) {
    const response = await request.post(`/api/auth/${route}`, {
      data: { email: ADA },
      headers: { Origin: "http://localhost:3100" },
    });
    expect(response.status(), `POST /api/auth/${route}`).toBe(404);
  }
  await expectNoMail();

  await signInAs(page, ADA);
  await setStatus(ADA, "active");
  for (const path of missingPages) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status(), `active user GET ${path}`).toBe(404);
  }
});
