import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST as signupPost } from "@/app/api/auth/signup/route";
import { GET as tripGet } from "@/app/api/trips/[tripId]/route";
import { GET as tripsGet, POST as tripsPost } from "@/app/api/trips/route";
import { SESSION_COOKIE_NAME } from "@/infrastructure/auth/cookie-session";
import {
  resetGlobalDbForTests,
  setGlobalDbHandleForTests,
  type DbHandle,
} from "@/infrastructure/db/client";
import { createTestDbHandle, truncateAllTables } from "./helpers";

async function signupAndGetCookie(username: string): Promise<string> {
  const res = await signupPost(
    new Request("http://localhost/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username }),
    }),
  );
  expect(res.status).toBe(201);
  const cookie = res.headers
    .getSetCookie()
    .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  return cookie!.split(";")[0]!;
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

  it("supports solo and multi-participant trip creation, scoping, 403, and 404 errors", async () => {
    const aliceCookie = await signupAndGetCookie("alice");
    const bobCookie = await signupAndGetCookie("bob");
    const carolCookie = await signupAndGetCookie("carol");

    // Empty initial list
    const initial = await tripsGet(
      new Request("http://localhost/api/trips", {
        headers: { cookie: aliceCookie },
      }),
    );
    expect(initial.status).toBe(200);
    expect(await initial.json()).toEqual([]);

    // Unknown participant rejected
    const badParticipant = await tripsPost(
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
    expect(badParticipant.status).toBe(404);

    // Solo trip creation (blank participants)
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

    // Group trip creation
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
    expect(groupTrip.participants.map((p: { username: string }) => p.username)).toEqual([
      "alice",
      "bob",
    ]);

    // Participant can fetch trip by ID; non-participant gets 403; unknown gets 404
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
      new Request("http://localhost/api/trips/00000000-0000-0000-0000-000000000000", {
        headers: { cookie: aliceCookie },
      }),
      {
        params: Promise.resolve({
          tripId: "00000000-0000-0000-0000-000000000000",
        }),
      },
    );
    expect(notFound.status).toBe(404);
  });
});
