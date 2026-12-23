import type { APIRequestContext } from "@playwright/test";
import {
  ADA,
  APP_URL,
  createVerified,
  expect,
  expectRedirect,
  setStatus,
  signInAs,
  test,
  theUser,
} from "../fixtures/s010a";

const expectApiError = async (
  api: APIRequestContext,
  method: "GET" | "POST",
  status: number,
  code: string,
): Promise<void> => {
  const response = await api.fetch("/api/compounds", {
    method,
    maxRedirects: 0,
    headers: { Origin: APP_URL },
    data: method === "POST" ? { smiles: "CCO" } : undefined,
  });
  expect(response.status(), `${method} /api/compounds`).toBe(status);
  expect(await response.json()).toEqual({ code });
};

test("S010a-AC25 a pending user is redirected to /pending from every other page", async ({ page }) => {
  await createVerified(ADA);
  await signInAs(page);

  for (const path of ["/", "/compounds", "/admin", "/does-not-exist", "/sign-in", "/sign-up"]) {
    const response = await expectRedirect(page.request, path, "/pending");
    expect(await response.text(), `body of GET ${path}`).not.toMatch(
      /<h1|<form|type="password"|could not be found/i,
    );
  }
});

test("S010a-AC26 the API refuses a pending user with account_pending", async ({ page }) => {
  await createVerified(ADA);
  await signInAs(page);

  await expectApiError(page.request, "GET", 403, "account_pending");
  await expectApiError(page.request, "POST", 403, "account_pending");

  const response = await page.request.get("/api/auth/get-session");
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.session).toBeTruthy();
  expect(body.user.email).toBe(ADA);
  expect(body.user.status).toBe("pending");
});

test("S010a-AC27 anonymous users get the landing page and are otherwise refused", async ({ page, request }) => {
  for (const path of ["/pending", "/compounds", "/admin"]) {
    await expectRedirect(request, path, "/sign-in");
  }
  await expectApiError(request, "GET", 401, "unauthenticated");

  await page.goto("/");
  await expect(page).toHaveTitle("Flimsy");
  await expect(page.getByRole("heading", { level: 1, name: "Flimsy" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  await expect(page.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/sign-up");
});

test("S010a-AC28 a status change takes effect on the next request", async ({ page }) => {
  await createVerified(ADA);
  await signInAs(page);
  await expectRedirect(page.request, "/", "/pending");

  for (const blocked of ["pending", "rejected", "deactivated"]) {
    await setStatus(ADA, "active");
    expect((await theUser(ADA)).status).toBe("active");
    const home = await page.request.get("/", { maxRedirects: 0 });
    expect(home.status()).toBe(200);
    expect(await home.text()).toMatch(/<h1[^>]*>\s*Flimsy\s*<\/h1>/);
    for (const path of ["/pending", "/sign-in", "/sign-up"]) {
      await expectRedirect(page.request, path, "/");
    }
    const missing = await page.request.get("/api/does-not-exist", { maxRedirects: 0 });
    expect(missing.status()).toBe(404);

    await setStatus(ADA, blocked);
    await expectRedirect(page.request, "/", "/pending");
    await expectApiError(page.request, "GET", 403, "account_pending");
  }
});
