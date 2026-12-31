import { expect, test } from "@playwright/test";

function uniqueUser(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

test.describe("landing and authentication parity", () => {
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

  test("signup, duplicate username link, login error link, authenticated landing, and logout", async ({
    page,
  }) => {
    const username = uniqueUser("alice");

    // Sign up via Enter key
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Sign Up!" })).toBeVisible();
    const signupInput = page.locator("#signup-username");
    await signupInput.fill("invalid name!");
    await signupInput.press("Enter");
    await expect(page.getByTestId("status-error")).toContainText(
      /improper characters/i,
    );

    await signupInput.fill(username);
    await signupInput.press("Enter");
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("header-greeting")).toContainText(
      `Hi ${username}!`,
    );

    // Authenticated landing page shows Hi user, Dashboard, Log out
    await page.goto("/");
    await expect(page.getByText(`Hi ${username}!`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Log In" })).toBeVisible();

    // Duplicate signup shows link to /login
    await page.goto("/signup");
    await page.locator("#signup-username").fill(username);
    await page.locator("#signup-username").press("Enter");
    await expect(page.getByTestId("status-error")).toContainText(/taken/i);
    await expect(page.getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      "/login",
    );

    // Unknown login shows link to /signup
    await page.goto("/login");
    await page.locator("#login-username").fill(uniqueUser("ghost"));
    await page.locator("#login-username").press("Enter");
    await expect(page.getByTestId("status-error")).toContainText(/not found/i);
    await expect(page.getByRole("link", { name: "Sign up" })).toHaveAttribute(
      "href",
      "/signup",
    );

    // Valid login succeeds and redirects to /dashboard
    await page.locator("#login-username").fill(username);
    await page.locator("#login-username").press("Enter");
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("header-greeting")).toContainText(
      `Hi ${username}!`,
    );
  });
});
