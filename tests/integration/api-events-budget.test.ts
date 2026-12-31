import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET as allBudgetsGet } from "@/app/api/budget/route";
import { POST as addParticipantsPost } from "@/app/api/events/[eventId]/participants/route";
import { GET as tripBudgetGet } from "@/app/api/trips/[tripId]/budget/route";
import {
  GET as tripEventsGet,
  POST as tripEventsPost,
} from "@/app/api/trips/[tripId]/events/route";
import { POST as tripsPost } from "@/app/api/trips/route";
import {
  resetGlobalDbForTests,
  setGlobalDbHandleForTests,
  type DbHandle,
} from "@/infrastructure/db/client";
import {
  createDirectFriendship,
  createTestDbHandle,
  signupViaBetterAuth,
  truncateAllTables,
} from "./helpers";

async function signup(username: string): Promise<{ cookie: string; id: string }> {
  const { response, cookie, user } = await signupViaBetterAuth(username);
  expect(response.status).toBe(200);
  expect(cookie).toBeTruthy();
  expect(user?.id).toBeTruthy();
  return { cookie, id: user!.id };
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
    const alice = await signup("alice");
    const bob = await signup("bob");
    const carol = await signup("carol");
    const aliceCookie = alice.cookie;
    const bobCookie = bob.cookie;
    const carolCookie = carol.cookie;
    await createDirectFriendship(handle, alice.id, bob.id);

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
