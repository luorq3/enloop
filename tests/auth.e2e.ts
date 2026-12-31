import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

function credentials() {
  return { email: randomUUID() + "@example.test", password: randomUUID() };
}

async function enterCredentials(page: Page, login: ReturnType<typeof credentials>) {
  await page.getByLabel("Email", { exact: true }).fill(login.email);
  await page.getByLabel("Password", { exact: true }).fill(login.password);
}

async function register(request: APIRequestContext, timeZone: string) {
  const login = credentials();
  const response = await request.post("/api/auth/sign-up/email", {
    data: { ...login, name: "Test learner", timeZone },
  });
  expect(response.status()).toBe(200);
  return login;
}

test("registration keeps the account zone on another device and sign-out ends only this session", async ({ page, browser }) => {
  const login = credentials();
  await page.goto("/");
  await expect(page.locator("form")).toHaveAttribute("method", "post");
  await page.getByRole("button", { name: "Create account" }).click();
  await enterCredentials(page, login);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(login.email)).toBeVisible();
  await expect(page.getByText("Asia/Shanghai")).toBeVisible();
  const second = await browser.newPage({ timezoneId: "America/New_York" });
  await second.goto("/");
  await enterCredentials(second, login);
  await second.getByRole("button", { name: "Sign in" }).click();
  await expect(second.getByText("Asia/Shanghai")).toBeVisible();
  const priorSession = await browser.newContext({ storageState: await page.context().storageState() });
  await expectSignedIn(priorSession.request, login.email);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  const revoked = await priorSession.request.get("/api/auth/get-session");
  expect(revoked.status()).toBe(200);
  expect(await revoked.json()).toBeNull();
  await priorSession.close();
  await page.reload();
  await expect(page.getByText(login.email)).toHaveCount(0);
  await second.reload();
  await expect(second.getByText(login.email)).toBeVisible();
  await second.close();
});

async function expectSignedIn(request: APIRequestContext, email: string) {
  const response = await request.get("/api/auth/get-session");
  expect(response.status()).toBe(200);
  expect((await response.json()).user.email).toBe(email);
}

test("another account cannot read or update this user's profile", async ({ request, playwright, baseURL }) => {
  const other = await playwright.request.newContext({ baseURL });
  const first = await register(request, "UTC");
  const second = await register(other, "Asia/Shanghai");
  const { user } = await (await request.get("/api/auth/get-session")).json();
  const read = await other.get("/api/auth/get-session", { params: { userId: user.id } });
  expect((await read.json()).user.email).toBe(second.email);
  const write = await other.post("/api/auth/update-user", {
    data: { userId: user.id, timeZone: "Asia/Tokyo" },
  });
  expect(write.status()).toBe(404);
  const unchanged = await (await request.get("/api/auth/get-session")).json();
  expect(unchanged.user).toMatchObject({ email: first.email, timeZone: "UTC" });
  await other.dispose();
});

test("invalid time zones and failed sign-ins leave the browser signed out", async ({ page }) => {
  const login = credentials();
  const tryInvalidZone = () => page.request.post("/api/auth/sign-up/email", {
    data: { ...login, name: "Test learner", timeZone: "Invalid/Zone" },
  });
  let invalid = await tryInvalidZone();
  // All test accounts share one loopback IP. Respect Better Auth's production limit.
  if (invalid.status() === 429) {
    const seconds = Number(invalid.headers()["x-retry-after"]);
    expect(seconds).toBeLessThanOrEqual(10);
    await wait((seconds + 1) * 1000);
    invalid = await tryInvalidZone();
  }
  expect(invalid.status()).toBe(400);
  await page.goto("/");
  await enterCredentials(page, login);
  await page.route("**/api/auth/sign-in/email", (route) => route.abort(), { times: 1 });
  await page.getByRole("button", { name: "Sign in" }).click();
  const alert = page.locator("form").getByRole("alert");
  await expect(alert).toContainText("Check your connection");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(alert).toContainText("Check your email");
  const session = await page.request.get("/api/auth/get-session");
  expect(await session.json()).toBeNull();
});
