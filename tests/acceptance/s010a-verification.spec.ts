import {
  ADA,
  SHORT_TTL_URL,
  TEXT,
  UNV,
  allUsers,
  apiSignUp,
  expect,
  expectHeading,
  expectNoSessionCookie,
  locationOf,
  openLink,
  pathOf,
  signUpOk,
  sleep,
  test,
  theUser,
  verificationLink,
  verify,
  waitForMail,
} from "../fixtures/s010a";

test("S010a-AC10 opening the link verifies the email, stays pending and does not sign in", async ({ page }) => {
  await signUpOk(ADA);
  await page.goto(await verificationLink(ADA));

  expect(pathOf(page)).toBe("/verify-email?status=verified");
  await expectHeading(page, TEXT.verified);
  const user = await theUser(ADA);
  expect(user.email_verified).toBe(true);
  expect(user.status).toBe("pending");
  await expectNoSessionCookie(page);
});

test("S010a-AC11 a used verification link is invalid and changes nothing", async ({ page }) => {
  await signUpOk(ADA);
  const link = await verificationLink(ADA);
  await verify(ADA);
  const before = await allUsers();

  await page.goto(link);

  expect(pathOf(page)).toBe("/verify-email?status=invalid");
  await expectHeading(page, TEXT.invalidLink);
  expect(await allUsers()).toEqual(before);
  await expectNoSessionCookie(page);
});

test("S010a-AC12 a link older than FLIMSY_VERIFY_TTL_SECONDS is invalid", async ({ page, request }) => {
  const response = await apiSignUp(request, { email: ADA }, SHORT_TTL_URL);
  expect(response.status()).toBe(200);
  const link = await verificationLink(ADA);

  await sleep(3000);
  await page.goto(link);

  expect(pathOf(page)).toBe("/verify-email?status=invalid");
  expect((await theUser(ADA)).email_verified).toBe(false);
});

test("S010a-AC12 by default a fresh link is accepted and the email states a 24-hour lifetime", async () => {
  await signUpOk(ADA);
  const mail = await waitForMail(ADA);
  expect(mail.body).toMatch(/24[\s-]*hours?/i);

  await verify(ADA);
  expect((await theUser(ADA)).email_verified).toBe(true);
});

test("S010a-AC13 a tampered token is invalid and no account changes", async ({ page }) => {
  await signUpOk(UNV);
  await signUpOk(ADA);
  const url = new URL(await verificationLink(ADA));
  const token = url.searchParams.get("token") ?? "";
  // Not the last character: in base64 its low bits may not change the decoded value.
  let index = token.length - 10;
  while (token[index] === ".") index -= 1;
  const replacement = token[index] === "A" ? "B" : "A";
  url.searchParams.set("token", token.slice(0, index) + replacement + token.slice(index + 1));
  const before = await allUsers();

  await page.goto(url.toString());

  expect(pathOf(page)).toBe("/verify-email?status=invalid");
  await expectHeading(page, TEXT.invalidLink);
  expect(await allUsers()).toEqual(before);
});

test("S010a-AC14 opening one link twice at the same time verifies without a server error", async () => {
  await signUpOk(ADA);
  const link = await verificationLink(ADA);

  const responses = await Promise.all([openLink(link), openLink(link)]);

  const targets = responses.map(locationOf);
  for (const response of responses) {
    expect(response.status()).toBe(302);
  }
  for (const target of targets) {
    expect(["/verify-email?status=verified", "/verify-email?status=invalid"]).toContain(target);
  }
  expect(targets).toContain("/verify-email?status=verified");
  expect((await theUser(ADA)).email_verified).toBe(true);
});
