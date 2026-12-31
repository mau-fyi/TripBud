import { expect, test } from "@playwright/test";
import { signUpViaUi, uniqueUser } from "./helpers";

test.describe("friends invite link, pre-signup handoff, approval, and autofill", () => {
  test("preserves invite across signup, requires mutual approval, supports link regeneration and friend removal", async ({
    browser,
  }) => {
    const alice = uniqueUser("alice");
    const bob = uniqueUser("bob");
    const carol = uniqueUser("carol");

    // 1. Alice signs up and visits /friends to get her personal invite link
    const aliceContext = await browser.newContext();
    const alicePage = await aliceContext.newPage();
    await signUpViaUi(alicePage, alice);
    await alicePage.getByRole("link", { name: "Friends" }).click();
    await expect(alicePage).toHaveURL(/\/friends$/);

    const firstInviteUrl = await alicePage
      .getByTestId("invite-link-input")
      .inputValue();
    expect(firstInviteUrl).toContain("/invite/");
    const firstInvitePath = new URL(firstInviteUrl).pathname;

    // 2. Unauthenticated Bob opens Alice's invite link -> sees inviter username -> signs up
    const bobContext = await browser.newContext();
    const bobPage = await bobContext.newPage();
    await bobPage.goto(firstInvitePath);
    await expect(bobPage.getByTestId("invite-landing-card")).toContainText(
      alice.username,
    );

    await bobPage.getByRole("link", { name: "Sign Up" }).click();
    await expect(bobPage).toHaveURL(/\/signup$/);
    await bobPage.locator("#signup-username").fill(bob.username);
    await bobPage.locator("#signup-email").fill(bob.email);
    await bobPage.locator("#signup-password").fill(bob.password);
    await bobPage.getByRole("button", { name: "Sign Up" }).click();
    await expect(bobPage).toHaveURL(/\/dashboard$/);

    // 3. Bob automatically sees the confirmation popup on /dashboard
    const modal = bobPage.getByTestId("friend-invite-modal");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(alice.username);

    await bobPage.getByTestId("send-friend-request-btn").click();
    await expect(modal).toContainText(/Friend request sent/i);
    await bobPage.getByTestId("friend-invite-done-btn").click();
    await expect(modal).toBeHidden();

    // Reloading dashboard does not re-trigger the popup
    await bobPage.reload();
    await expect(bobPage.getByTestId("friend-invite-modal")).toHaveCount(0);

    // Bob sees Alice in outgoing requests, NOT yet in friends
    await bobPage.getByRole("link", { name: "Friends" }).click();
    await expect(
      bobPage.getByTestId(`outgoing-request-${alice.username}`),
    ).toBeVisible();
    await expect(
      bobPage.getByTestId(`friend-row-${alice.username}`),
    ).toHaveCount(0);

    // 4. Alice approves Bob's incoming friend request
    await alicePage.reload();
    const bobIncoming = alicePage.getByTestId(
      `incoming-request-${bob.username}`,
    );
    await expect(bobIncoming).toBeVisible();
    await bobIncoming.getByTestId("approve-request-btn").click();
    await expect(
      alicePage.getByTestId(`friend-row-${bob.username}`),
    ).toBeVisible();

    // Bob now sees Alice as an accepted friend
    await bobPage.reload();
    await expect(
      bobPage.getByTestId(`friend-row-${alice.username}`),
    ).toBeVisible();

    // 5. Alice regenerates her invite link -> old link immediately invalid
    await alicePage.getByTestId("regenerate-invite-link-btn").click();
    await expect(alicePage.getByTestId("status-success")).toContainText(
      /regenerated/i,
    );
    const secondInviteUrl = await alicePage
      .getByTestId("invite-link-input")
      .inputValue();
    expect(secondInviteUrl).not.toBe(firstInviteUrl);
    const secondInvitePath = new URL(secondInviteUrl).pathname;

    // 6. Carol checks old link -> invalid; checks new link while signed in -> sends request -> Alice declines
    const carolContext = await browser.newContext();
    const carolPage = await carolContext.newPage();
    await carolPage.goto(firstInvitePath);
    await expect(carolPage.getByTestId("invite-invalid")).toBeVisible();

    await signUpViaUi(carolPage, carol);
    await carolPage.goto(secondInvitePath);
    await expect(carolPage.getByTestId("friend-invite-modal")).toBeVisible();
    await carolPage.getByTestId("send-friend-request-btn").click();
    await carolPage.getByTestId("friend-invite-done-btn").click();

    await alicePage.reload();
    const carolIncoming = alicePage.getByTestId(
      `incoming-request-${carol.username}`,
    );
    await expect(carolIncoming).toBeVisible();
    await carolIncoming.getByTestId("decline-request-btn").click();
    await expect(carolIncoming).toHaveCount(0);
    await expect(
      alicePage.getByTestId(`friend-row-${carol.username}`),
    ).toHaveCount(0);

    // 7. Alice removes Bob -> Bob disappears from Alice's autofill on /trip/create
    await alicePage
      .getByTestId(`friend-row-${bob.username}`)
      .getByTestId("remove-friend-btn")
      .click();
    await expect(
      alicePage.getByTestId(`friend-row-${bob.username}`),
    ).toHaveCount(0);

    await alicePage.goto("/trip/create");
    await alicePage.locator("#text-input-participants").fill(bob.username);
    await expect(
      alicePage.getByTestId(`friend-suggestion-${bob.username}`),
    ).toHaveCount(0);

    await aliceContext.close();
    await bobContext.close();
    await carolContext.close();
  });
});
