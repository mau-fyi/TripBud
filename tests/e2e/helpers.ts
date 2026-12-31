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

export async function registerUserViaApi(
  request: APIRequestContext,
  user: { username: string; email: string; password: string },
): Promise<void> {
  const res = await request.post("/api/auth/sign-up/email", {
    data: {
      name: user.username,
      username: user.username,
      email: user.email,
      password: user.password,
    },
  });
  expect(res.status()).toBe(200);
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
