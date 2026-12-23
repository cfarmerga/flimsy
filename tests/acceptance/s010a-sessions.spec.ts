import {
  ADA,
  APP_URL,
  DAY_MS,
  TEXT,
  ageSession,
  cookieHeader,
  createVerified,
  expect,
  expectHeading,
  expectRedirect,
  getSession,
  pathOf,
  sessionsFor,
  signInAs,
  test,
  theSession,
  withAnonymous,
} from "../fixtures/s010a";

test("S010a-AC19 a session older than a day is extended to 7 days and the cookie re-issued", async ({ page }) => {
  await createVerified(ADA);
  const cookie = await signInAs(page);
  const { token } = await theSession(ADA);
  await ageSession(token, 2 * DAY_MS, new Date(Date.now() + 5 * DAY_MS));

  const requestedAt = Date.now();
  const response = await withAnonymous(async (api) => {
    const result = await api.get("/pending", { maxRedirects: 0, headers: cookieHeader(cookie) });
    expect(result.status()).toBe(200);
    expect(await result.text()).toContain(TEXT.pending);
    return result;
  });

  const { expires_at: expiresAt } = await theSession(ADA);
  expect(Math.abs(expiresAt.getTime() - (requestedAt + 7 * DAY_MS))).toBeLessThan(60_000);

  const reissued = response
    .headersArray()
    .filter((header) => header.name.toLowerCase() === "set-cookie")
    .map((header) => header.value)
    .find((value) => value.startsWith(`${cookie.name}=`));
  expect(reissued, "Set-Cookie for the session cookie").toBeDefined();
  const maxAge = /;\s*max-age=(\d+)/i.exec(reissued ?? "")?.[1];
  const expires = /;\s*expires=([^;]+)/i.exec(reissued ?? "")?.[1];
  const cookieExpiry = maxAge ? requestedAt + Number(maxAge) * 1000 : Date.parse(expires ?? "");
  expect(Math.abs(cookieExpiry - expiresAt.getTime())).toBeLessThan(60_000);
});

test("S010a-AC20 a recently issued session is not refreshed", async ({ page }) => {
  await createVerified(ADA);
  await signInAs(page);
  const { token } = await theSession(ADA);
  const hour = 60 * 60 * 1000;
  await ageSession(token, hour, new Date(Date.now() + 7 * DAY_MS - hour));
  const before = (await theSession(ADA)).expires_at;

  await page.goto("/pending");
  await expectHeading(page, TEXT.pending);

  expect((await theSession(ADA)).expires_at).toEqual(before);
});

test("S010a-AC21 an expired session is treated as signed out", async ({ page }) => {
  await createVerified(ADA);
  const cookie = await signInAs(page);
  const { token } = await theSession(ADA);
  await ageSession(token, 7 * DAY_MS, new Date(Date.now() - 60_000));
  const headers = cookieHeader(cookie);

  await withAnonymous(async (api) => {
    await expectRedirect(api, "/pending", "/sign-in", headers);
  });
  await withAnonymous(async (api) => {
    const response = await api.get("/api/compounds", { headers, maxRedirects: 0 });
    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ code: "unauthenticated" });
  });
  expect(await getSession(headers)).toBeNull();
});

test("S010a-AC22 sign-out deletes the session and clears the cookie", async ({ page }) => {
  await createVerified(ADA);
  const cookie = await signInAs(page);
  await page.goto("/pending");
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: "Sign out" }).click();

  await expect.poll(() => pathOf(page)).toBe("/sign-in");
  expect(await sessionsFor(ADA)).toHaveLength(0);
  const remaining = (await page.context().cookies()).filter((c) => c.name === cookie.name && c.value !== "");
  expect(remaining).toEqual([]);

  await withAnonymous(async (api) => {
    await expectRedirect(api, "/pending", "/sign-in", cookieHeader(cookie));
  });
  expect(await getSession(cookieHeader(cookie))).toBeNull();
});

test("S010a-AC23 sign-out ends only the current session, across its tabs", async ({ page, browser }) => {
  await createVerified(ADA);
  const otherContext = await browser.newContext({ baseURL: APP_URL });
  const otherPage = await otherContext.newPage();
  await signInAs(page);
  const cookieB = await signInAs(otherPage);
  expect(await sessionsFor(ADA)).toHaveLength(2);

  const secondTab = await page.context().newPage();
  await page.goto("/pending");
  await secondTab.goto("/pending");
  await expectHeading(secondTab, TEXT.pending);
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(() => pathOf(page)).toBe("/sign-in");

  await secondTab.goto("/pending");
  expect(pathOf(secondTab)).toBe("/sign-in");

  await otherPage.goto("/pending");
  expect(pathOf(otherPage)).toBe("/pending");
  await expectHeading(otherPage, TEXT.pending);
  expect(await sessionsFor(ADA)).toHaveLength(1);
  expect(await getSession(cookieHeader(cookieB))).not.toBeNull();
  await otherContext.close();
});

test("S010a-AC24 sign-out by GET or from another origin has no effect", async ({ page }) => {
  await createVerified(ADA);
  const cookie = await signInAs(page);

  await withAnonymous(async (api) => {
    await api.get("/api/auth/sign-out", { headers: cookieHeader(cookie), maxRedirects: 0 });
  });
  await withAnonymous(async (api) => {
    await api.post("/api/auth/sign-out", {
      headers: { ...cookieHeader(cookie), Origin: "http://evil.example.org" },
      maxRedirects: 0,
    });
  });

  expect(await sessionsFor(ADA)).toHaveLength(1);
  await page.goto("/pending");
  expect(pathOf(page)).toBe("/pending");
  await expectHeading(page, TEXT.pending);
});
