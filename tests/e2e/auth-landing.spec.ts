import { expect, test } from "@playwright/test";
import { uniqueUser } from "./helpers";

test.describe("landing and Better Auth credential parity", () => {
  test("unauthenticated landing shows Log In / Sign Up and /dashboard redirects to /login", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "TripBud" })).toBeVisible();
    await expect(page.getByText("budget trip buddy")).toBeVisible();
    await expect(page.getByRole("link", { name: "Log In" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign Up" })).toBeVisible();
    await expect(page.getByText("Simulate Login")).toHaveCount(0);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("credential signup, validation, username/email login, generic errors, and revocable logout", async ({
    page,
    context,
    request,
  }) => {
    const user = uniqueUser("Alice");

    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Sign Up!" })).toBeVisible();

    // Invalid username rejected
    await page.locator("#signup-username").fill("invalid name!");
    await page.locator("#signup-email").fill(user.email);
    await page.locator("#signup-password").fill(user.password);
    await page.getByRole("button", { name: "Sign Up" }).click();
    await expect(page.getByTestId("status-error")).toContainText(
      /improper characters/i,
    );

    // Weak password rejected (<12 chars)
    await page.locator("#signup-username").fill(user.username);
    await page.locator("#signup-password").fill("short123456");
    await page.getByRole("button", { name: "Sign Up" }).click();
    await expect(page.getByTestId("status-error")).toContainText(
      /at least 12 characters/i,
    );

    // Valid credential signup succeeds
    await page.locator("#signup-password").fill(user.password);
    await page.getByRole("button", { name: "Sign Up" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("header-greeting")).toContainText(
      `Hi ${user.username}!`,
    );

    // Capture active cookie before logout to verify server-side revocation
    const cookiesBeforeLogout = await context.cookies();
    const sessionCookieHeader = cookiesBeforeLogout
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");
    expect(sessionCookieHeader).toContain("better-auth.session_token=");

    // Authenticated landing page shows Hi user, Dashboard, Log out
    await page.goto("/");
    await expect(page.getByText(`Hi ${user.username}!`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Log In" })).toBeVisible();

    // Replaying pre-logout cookie against /api/trips MUST be rejected (401)
    const replayRes = await request.get("/api/trips", {
      headers: { cookie: sessionCookieHeader },
    });
    expect(replayRes.status()).toBe(401);

    // Duplicate signup shows inline error with link to /login
    await page.goto("/signup");
    await page.locator("#signup-username").fill(user.username);
    await page.locator("#signup-email").fill("different@example.com");
    await page.locator("#signup-password").fill(user.password);
    await page.getByRole("button", { name: "Sign Up" }).click();
    await expect(page.getByTestId("status-error")).toContainText(/taken/i);
    await expect(
      page.getByTestId("status-error").getByRole("link", { name: "Login" }),
    ).toHaveAttribute("href", "/login");

    // Unknown account and wrong password produce the same generic invalid-credentials message
    await page.goto("/login");
    await page.locator("#login-identifier").fill("nonexistent_user_xyz");
    await page.locator("#login-password").fill(user.password);
    await page.getByRole("button", { name: "Log In" }).click();
    await expect(page.getByTestId("status-error")).toContainText(
      /invalid username\/email or password/i,
    );
    await expect(
      page.getByTestId("status-error").getByRole("link", { name: "Sign up" }),
    ).toHaveAttribute("href", "/signup");

    await page.locator("#login-identifier").fill(user.username);
    await page.locator("#login-password").fill("WrongPassword999!");
    await page.getByRole("button", { name: "Log In" }).click();
    await expect(page.getByTestId("status-error")).toContainText(
      /invalid username\/email or password/i,
    );

    // Valid sign-in using username + password succeeds
    await page.locator("#login-password").fill(user.password);
    await page.getByRole("button", { name: "Log In" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("header-greeting")).toContainText(
      `Hi ${user.username}!`,
    );

    // Logout, then sign in using email + password succeeds
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/login");
    await page.locator("#login-identifier").fill(user.email);
    await page.locator("#login-password").fill(user.password);
    await page.getByRole("button", { name: "Log In" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
