import {
  ADA,
  APP_URL,
  PASSWORD,
  TEXT,
  UNV,
  allMail,
  allUsers,
  apiSignIn,
  apiSignUp,
  clearMail,
  createVerified,
  dumpRows,
  expect,
  expectFormError,
  expectHeading,
  expectNoMail,
  expectNoSessionCookie,
  mailTo,
  openLink,
  pathOf,
  signUpOk,
  submitSignUp,
  test,
  theUser,
  usersByEmail,
  verificationLink,
  verificationLinks,
  verify,
  waitForMail,
  withAnonymous,
  locationOf,
} from "../fixtures/s010a";

test("S010a-AC1 sign-up form creates a pending unverified account and emails a verification link", async ({
  page,
}) => {
  await submitSignUp(page, { name: "Ada Chem", email: ADA });

  await expect(page).toHaveURL(`${APP_URL}/check-email`);
  await expectHeading(page, TEXT.checkEmail);
  const user = await theUser(ADA);
  expect(user.status).toBe("pending");
  expect(user.email_verified).toBe(false);
  expect(user.name).toBe("Ada Chem");
  await expectNoSessionCookie(page);

  const mail = await waitForMail(ADA);
  expect(await mailTo(ADA)).toHaveLength(1);
  expect(mail.subject).toBe("Verify your Flimsy email");
  const links = verificationLinks(mail);
  expect(links).toHaveLength(1);
  expect(links[0].startsWith(`${APP_URL}/api/auth/verify-email?token=`)).toBe(true);
  expect(mail.body).not.toContain(PASSWORD);
});

test("S010a-AC2 an 11-character password is refused by the form and the API", async ({ page, request }) => {
  await submitSignUp(page, { email: ADA, password: "abcdefghijk" });
  await expectFormError(page, "/sign-up", TEXT.tooShort);

  const response = await apiSignUp(request, { email: ADA, password: "abcdefghijk" });
  expect(response.status()).toBe(400);
  expect((await response.json()).code).toBe("PASSWORD_TOO_SHORT");

  expect(await usersByEmail(ADA)).toHaveLength(0);
  await expectNoMail();
});

test("S010a-AC3 passwords need no composition rules and may be non-ASCII", async ({ page }) => {
  const accounts = [
    { email: "z@example.org", password: "zzzzzzzzzzzz" },
    { email: "u@example.org", password: "pässwörd-äöü" },
  ];
  for (const { email, password } of accounts) {
    await page.context().clearCookies();
    await submitSignUp(page, { email, password });
    await expect(page).toHaveURL(`${APP_URL}/check-email`);
    await theUser(email);
    await verify(email);
    await withAnonymous(async (api) => {
      expect((await apiSignIn(api, email, password)).status(), `sign-in of ${email}`).toBe(200);
    });
  }
});

test("S010a-AC4 password length is counted in code points, from 12 to 128", async ({ page, request }) => {
  const short = await apiSignUp(request, { email: "emoji@example.org", password: "🧪".repeat(6) });
  expect(short.status()).toBe(400);
  expect((await short.json()).code).toBe("PASSWORD_TOO_SHORT");

  await withAnonymous(async (api) => {
    const max = await apiSignUp(api, { email: "max@example.org", password: "a".repeat(128) });
    expect(max.status()).toBe(200);
  });
  await theUser("max@example.org");

  const long = await apiSignUp(request, { email: "long@example.org", password: "a".repeat(129) });
  expect(long.status()).toBe(400);
  expect((await long.json()).code).toBe("PASSWORD_TOO_LONG");

  await submitSignUp(page, { email: "long@example.org", password: "a".repeat(129) });
  await expectFormError(page, "/sign-up", TEXT.tooLong);

  expect((await allUsers()).map((user) => user.email)).toEqual(["max@example.org"]);
});

test("S010a-AC5 rejects an invalid email and a missing name", async ({ page, request }) => {
  const invalid = await apiSignUp(request, { email: "not-an-email" });
  expect(invalid.status()).toBe(400);
  expect((await invalid.json()).code).toBe("INVALID_EMAIL");

  await submitSignUp(page, { email: "not-an-email" });
  await expectFormError(page, "/sign-up", TEXT.invalidEmail);

  for (const name of ["", "   "]) {
    const response = await apiSignUp(request, { email: ADA, name });
    expect(response.status(), `name ${JSON.stringify(name)}`).toBe(400);
  }

  expect(await allUsers()).toHaveLength(0);
  await expectNoMail();
});

test("S010a-AC6 sign-up ignores status, emailVerified and role fields", async ({ request }) => {
  const response = await apiSignUp(request, {
    email: "eve@example.org",
    status: "active",
    emailVerified: true,
    role: "admin",
  });
  expect(response.status()).toBe(200);

  const user = await theUser("eve@example.org");
  expect(user.status).toBe("pending");
  expect(user.email_verified).toBe(false);
  expect(await dumpRows()).not.toContain('"admin"');
});

test("S010a-AC7 email is trimmed and lower-cased at sign-up and sign-in", async ({ page }) => {
  await submitSignUp(page, { email: " ADA@Example.org " });
  await expect(page).toHaveURL(`${APP_URL}/check-email`);
  expect((await allUsers()).map((user) => user.email)).toEqual([ADA]);

  await verify(ADA);
  await withAnonymous(async (api) => {
    expect((await apiSignIn(api, "Ada@Example.ORG")).status()).toBe(200);
  });
});

test("S010a-AC8 sign-up with an existing email is refused visibly and changes nothing", async ({ page }) => {
  await createVerified(ADA);
  await signUpOk(UNV);
  const originalLink = await verificationLink(UNV);
  await clearMail();

  const other = "another long password";
  for (const email of [ADA, " ADA@Example.org ", UNV]) {
    await withAnonymous(async (api) => {
      const response = await apiSignUp(api, { email, password: other });
      expect(response.status(), `API sign-up as "${email}"`).toBe(422);
      expect((await response.json()).code).toBe("USER_ALREADY_EXISTS");
    });
    await submitSignUp(page, { email, password: other });
    await expectFormError(page, "/sign-up", TEXT.duplicateEmail);
  }
  await expectNoMail();
  expect((await allUsers()).map((user) => user.email)).toEqual([ADA, UNV]);

  await withAnonymous(async (api) => {
    expect((await apiSignIn(api, ADA)).status()).toBe(200);
  });
  await withAnonymous(async (api) => {
    expect((await apiSignIn(api, ADA, other)).status()).toBe(401);
  });
  const verified = await openLink(originalLink);
  expect(locationOf(verified)).toBe("/verify-email?status=verified");
  await withAnonymous(async (api) => {
    expect((await apiSignIn(api, UNV)).status()).toBe(200);
  });
});

test("S010a-AC9 concurrent sign-ups for one email create one account and send one email", async () => {
  const email = "carol@example.org";
  const results = await Promise.all(
    [1, 2, 3, 4, 5].map((n) =>
      withAnonymous(async (api) => {
        const response = await apiSignUp(api, { email, password: `concurrent password ${n}` });
        return { status: response.status(), body: await response.text() };
      }),
    ),
  );

  expect(results.map((result) => result.status).sort()).toEqual([200, 422, 422, 422, 422]);
  for (const result of results.filter((r) => r.status === 422)) {
    expect(JSON.parse(result.body).code).toBe("USER_ALREADY_EXISTS");
  }
  await theUser(email);
  await waitForMail(email);
  // Allow any surplus message to arrive before counting.
  await new Promise((resolve) => setTimeout(resolve, 1500));
  expect(await allMail()).toHaveLength(1);
});

test("S010a-AC29 every sign-up path creates pending accounts, verified or not", async ({ page, request }) => {
  await submitSignUp(page, { email: "form@example.org" });
  await expect.poll(() => pathOf(page)).toBe("/check-email");

  const extra = await apiSignUp(request, {
    email: "eve@example.org",
    status: "active",
    emailVerified: true,
    role: "admin",
  });
  expect(extra.status()).toBe(200);

  await signUpOk(" ADA@Example.org ");

  await Promise.all(
    [1, 2, 3, 4, 5].map((n) =>
      withAnonymous((api) => apiSignUp(api, { email: "carol@example.org", password: `concurrent password ${n}` })),
    ),
  );

  await verify("form@example.org");
  await verify("eve@example.org");
  await verify(ADA);

  const users = await allUsers();
  expect(users.map((user) => user.email)).toEqual([ADA, "carol@example.org", "eve@example.org", "form@example.org"]);
  expect(users.map((user) => user.status)).toEqual(["pending", "pending", "pending", "pending"]);
  expect(users.filter((user) => user.email_verified)).toHaveLength(3);
});
