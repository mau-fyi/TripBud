import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const E2E_PASSWORD = "StrongPassword123!";

export function uniqueUser(prefix: string): {
  username: string;
  email: string;
  password: string;
} {
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const username = `${prefix}_${suffix}`;
  return {
    username,
    email: `${username.toLowerCase()}@example.com`,
    password: E2E_PASSWORD,
  };
}

const E2E_ORIGIN =
  process.env.PLAYWRIGHT_BASE_URL ??
  `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT ?? "3100"}`;

export async function registerUserViaApi(
  request: APIRequestContext,
  user: { username: string; email: string; password: string },
): Promise<string> {
  const res = await request.post("/api/auth/sign-up/email", {
    headers: {
      cookie: "",
      origin: E2E_ORIGIN,
    },
    data: {
      name: user.username,
      username: user.username,
      email: user.email,
      password: user.password,
    },
  });
  expect(res.status()).toBe(200);
  const setCookie = res.headers()["set-cookie"] ?? "";
  return setCookie
    .split(/,(?=\s*[^;]+=)/)
    .map((part) => part.split(";")[0]!.trim())
    .filter(Boolean)
    .join("; ");
}

export async function befriendPageUserWithCookieUser(
  page: Page,
  otherUserCookie: string,
): Promise<void> {
  // Page user gets their invite link
  const linkRes = await page.request.get("/api/friends/invite-link");
  expect(linkRes.status()).toBe(200);
  const { code } = (await linkRes.json()) as { code: string };

  // Other user sends friend request using that invite code
  const sendRes = await page.request.post("/api/friends/requests", {
    headers: { cookie: otherUserCookie },
    data: { inviteCode: code },
  });
  expect(sendRes.status()).toBe(201);
  const req = (await sendRes.json()) as { id: string };

  // Page user approves the incoming request
  const approveRes = await page.request.post(
    `/api/friends/requests/${req.id}/approve`,
  );
  expect(approveRes.status()).toBe(200);
}

export async function signUpViaUi(
  page: Page,
  user: { username: string; email: string; password: string },
): Promise<void> {
  await page.goto("/signup");
  await page.locator("#signup-username").fill(user.username);
  await page.locator("#signup-email").fill(user.email);
  await page.locator("#signup-password").fill(user.password);
  await page.getByRole("button", { name: "Sign Up" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}
