import { expect, test } from "@playwright/test";

function uniqueUser(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

test.describe("dashboard parity", () => {
  test("shows initial prompt, highlights selected trip with Go To Trip, displays event-based budget, and logs out", async ({
    page,
    request,
  }) => {
    const bob = uniqueUser("bob");
    const alice = uniqueUser("alice");

    // Register bob first via standalone API request context
    const bobSignup = await request.post("/api/auth/signup", {
      data: { username: bob },
    });
    expect(bobSignup.status()).toBe(201);

    // Sign up alice via UI so page has alice's HttpOnly cookie
    await page.goto("/signup");
    await page.locator("#signup-username").fill(alice);
    await page.locator("#signup-username").press("Enter");
    await expect(page).toHaveURL(/\/dashboard$/);

    // Initial state before selecting a trip
    await expect(page.getByText("Select a trip to begin!")).toBeVisible();

    // Create a trip via alice's authenticated page context (0 events initially)
    const createTripRes = await page.request.post("/api/trips", {
      data: {
        title: "Paris Adventure",
        startDate: "2027-08-15",
        endDate: "2027-08-22",
        totalBudget: 2000,
        participants: [bob],
      },
    });
    expect(createTripRes.status()).toBe(201);
    const trip = (await createTripRes.json()) as { id: string };

    await page.reload();
    const card = page.getByTestId(`trip-card-${trip.id}`);
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("data-selected", "false");
    await expect(card.getByRole("link", { name: "Go To Trip" })).toHaveCount(0);

    // Selecting trip reveals Go To Trip and loads $ 0 contribution (0 events)
    await card.click();
    await expect(card).toHaveAttribute("data-selected", "true");
    await expect(card.getByRole("link", { name: "Go To Trip" })).toHaveAttribute(
      "href",
      `/trip/${trip.id}`,
    );
    await expect(page.getByTestId("budget-trip-title")).toHaveText(
      "Paris Adventure",
    );
    await expect(page.getByTestId("budget-trip-total")).toHaveText("$ 2000");
    await expect(page.getByTestId("budget-contribution")).toHaveText("$ 0");

    // Add shared event ($100 / 2 = $50) + alice-only event ($90) -> $140 for alice
    const e1 = await page.request.post(`/api/trips/${trip.id}/events`, {
      data: {
        title: "Louvre",
        date: "2027-08-16",
        location: "Paris",
        estimatedCost: 100,
      },
    });
    expect(e1.status()).toBe(201);

    const e2Res = await page.request.post(`/api/trips/${trip.id}/events`, {
      data: {
        title: "Opera",
        date: "2027-08-17",
        location: "Paris",
        estimatedCost: 90,
      },
    });
    expect(e2Res.status()).toBe(201);
    const e2 = (await e2Res.json()) as { id: string };

    const assign = await page.request.post(`/api/events/${e2.id}/participants`, {
      data: { usernames: [alice] },
    });
    expect(assign.status()).toBe(200);

    // Re-click card to refresh budget -> verifies event-based math ($140, NOT $2000/2=$1000)
    await card.click();
    await expect(page.getByTestId("budget-contribution")).toHaveText("$ 140");

    // Log out from dashboard returns to / and clears session
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "Log In" })).toBeVisible();

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });
});
