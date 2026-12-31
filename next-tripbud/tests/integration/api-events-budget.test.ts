import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST as signupPost } from "@/app/api/auth/signup/route";
import { GET as allBudgetsGet } from "@/app/api/budget/route";
import { POST as addParticipantsPost } from "@/app/api/events/[eventId]/participants/route";
import { GET as tripBudgetGet } from "@/app/api/trips/[tripId]/budget/route";
import {
  GET as tripEventsGet,
  POST as tripEventsPost,
} from "@/app/api/trips/[tripId]/events/route";
import { POST as tripsPost } from "@/app/api/trips/route";
import { SESSION_COOKIE_NAME } from "@/infrastructure/auth/cookie-session";
import {
  resetGlobalDbForTests,
  setGlobalDbHandleForTests,
  type DbHandle,
} from "@/infrastructure/db/client";
import { createTestDbHandle, truncateAllTables } from "./helpers";

async function signup(username: string): Promise<string> {
  const res = await signupPost(
    new Request("http://localhost/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username }),
    }),
  );
  expect(res.status).toBe(201);
  return res.headers
    .getSetCookie()
    .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`))!
    .split(";")[0]!;
}

describe("events and budget API routes integration", () => {
  let handle: DbHandle;

  beforeAll(async () => {
    handle = await createTestDbHandle();
    setGlobalDbHandleForTests(handle);
  });

  beforeEach(async () => {
    await truncateAllTables(handle);
  });

  afterAll(async () => {
    await resetGlobalDbForTests();
  });

  it("enforces event date bounds, empty event list, partial-success participants, and exact budget math", async () => {
    const aliceCookie = await signup("alice");
    const bobCookie = await signup("bob");
    const carolCookie = await signup("carol");

    const tripRes = await tripsPost(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({
          title: "Paris Adventure",
          startDate: "2027-08-15",
          endDate: "2027-08-22",
          totalBudget: 2000,
          participants: ["bob"],
        }),
      }),
    );
    const trip = await tripRes.json();

    // Empty events list returns [] and budget contribution is 0
    const emptyEventsRes = await tripEventsGet(
      new Request(`http://localhost/api/trips/${trip.id}/events`, {
        headers: { cookie: aliceCookie },
      }),
      { params: Promise.resolve({ tripId: trip.id }) },
    );
    expect(emptyEventsRes.status).toBe(200);
    expect(await emptyEventsRes.json()).toEqual([]);

    const emptyBudgetRes = await tripBudgetGet(
      new Request(`http://localhost/api/trips/${trip.id}/budget`, {
        headers: { cookie: aliceCookie },
      }),
      { params: Promise.resolve({ tripId: trip.id }) },
    );
    expect(emptyBudgetRes.status).toBe(200);
    expect(await emptyBudgetRes.json()).toEqual({
      tripId: trip.id,
      title: "Paris Adventure",
      tripBudget: 2000,
      contribution: 0,
    });

    // Out-of-range event date rejected with 400
    const badDateRes = await tripEventsPost(
      new Request(`http://localhost/api/trips/${trip.id}/events`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({
          title: "Early Flight",
          date: "2027-08-14",
          location: "CDG",
          estimatedCost: 500,
        }),
      }),
      { params: Promise.resolve({ tripId: trip.id }) },
    );
    expect(badDateRes.status).toBe(400);

    // Event 1: shared across all trip participants (100 / 2 = 50 each)
    const sharedRes = await tripEventsPost(
      new Request(`http://localhost/api/trips/${trip.id}/events`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({
          title: "Eiffel Tower",
          date: "2027-08-16",
          location: "Champ de Mars",
          estimatedCost: 100,
        }),
      }),
      { params: Promise.resolve({ tripId: trip.id }) },
    );
    expect(sharedRes.status).toBe(201);

    // Event 2: targeted exclusively to alice (90 for alice, 0 for bob)
    const targetedRes = await tripEventsPost(
      new Request(`http://localhost/api/trips/${trip.id}/events`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({
          title: "Opera Show",
          date: "2027-08-18",
          location: "Palais Garnier",
          estimatedCost: 90,
        }),
      }),
      { params: Promise.resolve({ tripId: trip.id }) },
    );
    expect(targetedRes.status).toBe(201);
    const targetedEvent = await targetedRes.json();

    // Assign alice + invalid + nonexistent user -> partial success 200
    const assignRes = await addParticipantsPost(
      new Request(
        `http://localhost/api/events/${targetedEvent.id}/participants`,
        {
          method: "POST",
          headers: { "content-type": "application/json", cookie: aliceCookie },
          body: JSON.stringify({ usernames: ["alice", "ghost", "bad!"] }),
        },
      ),
      { params: Promise.resolve({ eventId: targetedEvent.id }) },
    );
    expect(assignRes.status).toBe(200);
    const assignJson = await assignRes.json();
    expect(assignJson.associatedUsernames).toEqual(["alice"]);
    expect(assignJson.associatedUserIds).toHaveLength(1);
    expect(assignJson.failedToAdd).toHaveLength(2);

    // Verify exact event-based contribution for alice (140) and bob (50)
    const aliceBudget = await (
      await tripBudgetGet(
        new Request(`http://localhost/api/trips/${trip.id}/budget`, {
          headers: { cookie: aliceCookie },
        }),
        { params: Promise.resolve({ tripId: trip.id }) },
      )
    ).json();
    expect(aliceBudget.contribution).toBe(140);

    const bobBudgets = await (
      await allBudgetsGet(
        new Request("http://localhost/api/budget", {
          headers: { cookie: bobCookie },
        }),
      )
    ).json();
    expect(bobBudgets).toEqual([
      {
        tripId: trip.id,
        title: "Paris Adventure",
        tripBudget: 2000,
        contribution: 50,
      },
    ]);

    // Non-participant denied (403) and unauthenticated denied (401)
    expect(
      (
        await tripBudgetGet(
          new Request(`http://localhost/api/trips/${trip.id}/budget`, {
            headers: { cookie: carolCookie },
          }),
          { params: Promise.resolve({ tripId: trip.id }) },
        )
      ).status,
    ).toBe(403);

    expect(
      (await allBudgetsGet(new Request("http://localhost/api/budget"))).status,
    ).toBe(401);
  });
});
