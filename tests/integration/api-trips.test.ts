import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET as tripGet } from "@/app/api/trips/[tripId]/route";
import { GET as tripsGet, POST as tripsPost } from "@/app/api/trips/route";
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

async function signupAndGetUser(
  username: string,
): Promise<{ cookie: string; id: string }> {
  const { response, cookie, user } = await signupViaBetterAuth(username);
  expect(response.status).toBe(200);
  expect(cookie).toBeTruthy();
  expect(user?.id).toBeTruthy();
  return { cookie, id: user!.id };
}

describe("trips API routes integration", () => {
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

  it("enforces authentication on GET/POST /api/trips and GET /api/trips/:tripId", async () => {
    expect((await tripsGet(new Request("http://localhost/api/trips"))).status).toBe(
      401,
    );
    expect(
      (
        await tripsPost(
          new Request("http://localhost/api/trips", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await tripGet(new Request("http://localhost/api/trips/abc"), {
          params: Promise.resolve({ tripId: "abc" }),
        })
      ).status,
    ).toBe(401);
  });

  it("supports solo and friend-only multi-participant trip creation, scoping, non-enumerating 400, 403, and 404 errors", async () => {
    const alice = await signupAndGetUser("alice");
    const bob = await signupAndGetUser("bob");
    const carol = await signupAndGetUser("carol");
    const aliceCookie = alice.cookie;
    const bobCookie = bob.cookie;
    const carolCookie = carol.cookie;

    const initial = await tripsGet(
      new Request("http://localhost/api/trips", {
        headers: { cookie: aliceCookie },
      }),
    );
    expect(initial.status).toBe(200);
    expect(await initial.json()).toEqual([]);

    // Both unregistered username and registered non-friend return identical non-enumerating 400
    const unknownParticipant = await tripsPost(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({
          title: "Paris",
          startDate: "2027-08-15",
          endDate: "2027-08-22",
          totalBudget: 2000,
          participants: ["nobody"],
        }),
      }),
    );
    const nonFriendParticipant = await tripsPost(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({
          title: "Paris",
          startDate: "2027-08-15",
          endDate: "2027-08-22",
          totalBudget: 2000,
          participants: ["bob"],
        }),
      }),
    );
    expect(unknownParticipant.status).toBe(400);
    expect(nonFriendParticipant.status).toBe(400);
    const unknownBody = await unknownParticipant.json();
    const nonFriendBody = await nonFriendParticipant.json();
    expect(nonFriendBody).toEqual(unknownBody);

    // Establish accepted friendship between Alice and Bob
    await createDirectFriendship(handle, alice.id, bob.id);

    const soloRes = await tripsPost(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({
          title: "Solo Retreat",
          startDate: "2027-07-01",
          endDate: "2027-07-05",
          totalBudget: 800,
          participants: "",
        }),
      }),
    );
    expect(soloRes.status).toBe(201);
    const soloTrip = await soloRes.json();
    expect(soloTrip.participants).toHaveLength(1);

    const groupRes = await tripsPost(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({
          title: "Paris Adventure",
          startDate: "2027-08-15",
          endDate: "2027-08-22",
          totalBudget: 2000,
          participants: "bob, alice",
        }),
      }),
    );
    expect(groupRes.status).toBe(201);
    const groupTrip = await groupRes.json();
    expect(
      groupTrip.participants.map((p: { username: string }) => p.username),
    ).toEqual(["alice", "bob"]);

    const bobView = await tripGet(
      new Request(`http://localhost/api/trips/${groupTrip.id}`, {
        headers: { cookie: bobCookie },
      }),
      { params: Promise.resolve({ tripId: groupTrip.id }) },
    );
    expect(bobView.status).toBe(200);

    const carolDenied = await tripGet(
      new Request(`http://localhost/api/trips/${groupTrip.id}`, {
        headers: { cookie: carolCookie },
      }),
      { params: Promise.resolve({ tripId: groupTrip.id }) },
    );
    expect(carolDenied.status).toBe(403);

    const notFound = await tripGet(
      new Request(
        "http://localhost/api/trips/00000000-0000-0000-0000-000000000000",
        {
          headers: { cookie: aliceCookie },
        },
      ),
      {
        params: Promise.resolve({
          tripId: "00000000-0000-0000-0000-000000000000",
        }),
      },
    );
    expect(notFound.status).toBe(404);
  });
});
