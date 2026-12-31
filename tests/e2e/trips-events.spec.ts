import { expect, test } from "@playwright/test";
import { registerUserViaApi, signUpViaUi, uniqueUser } from "./helpers";

test.describe("trip and event full parity journey", () => {
  test("creates trip -> redirects to create event -> creates event -> renders trip dashboard & budget", async ({
    page,
    request,
  }) => {
    // Unauthenticated access to /trip/create redirects to /login
    await page.goto("/trip/create");
    await expect(page).toHaveURL(/\/login$/);

    const bob = uniqueUser("bob");
    const alice = uniqueUser("alice");

    await registerUserViaApi(request, bob);
    await signUpViaUi(page, alice);

    // Navigate to Create Trip
    await page.getByRole("link", { name: "Create a Trip" }).click();
    await expect(page).toHaveURL(/\/trip\/create$/);

    const startInput = page.locator("#text-input-start-date");
    const endInput = page.locator("#text-input-end-date");

    // Verify no stale max="2025-12", end date disabled until start date picked, and stale end date auto-clears
    await expect(startInput).not.toHaveAttribute("max", "2025-12");
    await expect(endInput).toBeDisabled();
    await startInput.fill("2027-08-15");
    await expect(endInput).toBeEnabled();
    await expect(endInput).toHaveAttribute("min", "2027-08-15");
    await endInput.fill("2027-08-18");
    // Moving start date past end date clears stale end date and updates min
    await startInput.fill("2027-08-20");
    await expect(endInput).toHaveValue("");
    await expect(endInput).toHaveAttribute("min", "2027-08-20");
    // Reset to target trip dates for rest of flow
    await startInput.fill("2027-08-15");
    await endInput.fill("2027-08-22");

    // Unknown participant renders inline error without leaving page
    await page.locator("#text-input-title").fill("Paris Adventure");
    await page.locator("#text-input-participants").fill("nonexistent_user_xyz");
    await page.locator("#text-input-totalBudget").fill("2000");
    await page.locator("#submit-btn").click();
    await expect(page.getByTestId("status-error")).toContainText(/not found/i);
    await expect(page).toHaveURL(/\/trip\/create$/);

    // Valid participant creates trip and redirects straight to Create Event
    await page.locator("#text-input-participants").fill(bob.username);
    await page.locator("#submit-btn").click();
    await expect(page).toHaveURL(/\/trip\/[^/]+\/event\/create$/);

    // Verify real trip title header and trip-bounded event date inputs
    await expect(page.getByTestId("header-current-trip")).toContainText(
      "Current trip: Paris Adventure",
    );
    const eventDateInput = page.locator("#input-date");
    await expect(eventDateInput).toHaveAttribute("min", "2027-08-15");
    await expect(eventDateInput).toHaveAttribute("max", "2027-08-22");

    // Out-of-range event date rejected inline
    await page.locator("#input-title").fill("Eiffel Tower");
    await eventDateInput.fill("2027-08-10");
    await page.locator("#input-location").fill("Champ de Mars");
    await page.locator("#input-estimatedCost").fill("100");
    await page.locator("#submit-btn").click();
    await expect(page.getByTestId("status-error")).toContainText(
      /within the trip dates/i,
    );

    // Valid event persists and redirects to Trip Dashboard
    await eventDateInput.fill("2027-08-16");
    await page.locator("#submit-btn").click();
    await expect(page).toHaveURL(/\/trip\/[^/]+$/);

    // Verify Trip Info & Event card rendering
    await expect(page.locator("#destination")).toHaveText("Paris Adventure");
    await expect(page.locator("#totalBudget")).toHaveText("2000");
    await expect(page.locator("#startDate")).toHaveText("Sun Aug 15 2027");
    await expect(page.locator("#endDate")).toHaveText("Sun Aug 22 2027");
    await expect(page.locator("#participants")).toContainText(alice.username);
    await expect(page.locator("#participants")).toContainText(bob.username);

    await expect(page.locator("#events-div")).toContainText("Eiffel Tower");
    await expect(page.locator("#events-div")).toContainText(
      "Estimated Cost $ 100",
    );
    await expect(page.locator("#events-div")).toContainText(
      "Location: Champ de Mars",
    );
    await expect(page.locator("#events-div")).toContainText("Mon Aug 16 2027");

    // Return to Dashboard and verify event-based budget ($100 / 2 = $50)
    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByText("Paris Adventure").click();
    await expect(page.getByTestId("budget-contribution")).toHaveText("$ 50");

    // Solo trip creation (blank participants) succeeds
    await page.getByRole("link", { name: "Create a Trip" }).click();
    await page.locator("#text-input-title").fill("Solo Kyoto");
    await page.locator("#text-input-start-date").fill("2027-10-01");
    await page.locator("#text-input-end-date").fill("2027-10-05");
    await page.locator("#text-input-totalBudget").fill("1200");
    await page.locator("#submit-btn").click();
    await expect(page).toHaveURL(/\/trip\/[^/]+\/event\/create$/);
    await expect(page.getByTestId("header-current-trip")).toContainText(
      "Current trip: Solo Kyoto",
    );
  });
});
