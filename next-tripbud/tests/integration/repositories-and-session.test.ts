import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ConflictError } from "@/domain/errors";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/infrastructure/auth/cookie-session";
import { createAppContainer } from "@/infrastructure/container";
import type { DbHandle } from "@/infrastructure/db/client";
import {
  createTestCookieSession,
  createTestDbHandle,
  MemoryCookieStore,
  truncateAllTables,
} from "./helpers";

describe("Drizzle repositories integration", () => {
  let handle: DbHandle;

  beforeAll(async () => {
    handle = await createTestDbHandle();
  });

  beforeEach(async () => {
    await truncateAllTables(handle);
  });

  afterAll(async () => {
    await handle.close();
  });

  it("persists users, enforces unique usernames, and safely handles invalid UUIDs", async () => {
    const { session } = createTestCookieSession();
    const { userRepo } = createAppContainer(handle.db, session);

    const alice = await userRepo.create("alice");
    const bob = await userRepo.create("bob");

    expect(await userRepo.findById(alice.id)).toEqual(alice);
    expect(await userRepo.findByUsername("alice")).toEqual(alice);
    expect(await userRepo.findById("not-a-uuid")).toBeNull();
    expect(await userRepo.findManyByUsernames(["alice", "bob", "ghost"])).toHaveLength(2);

    await expect(userRepo.create("alice")).rejects.toThrow(ConflictError);
    expect(bob.username).toBe("bob");
  });

  it("persists trips with participant scoping and ordered event queries", async () => {
    const { session } = createTestCookieSession();
    const { userRepo, tripRepo, eventRepo } = createAppContainer(handle.db, session);

    const alice = await userRepo.create("alice");
    const bob = await userRepo.create("bob");
    const carol = await userRepo.create("carol");

    const trip = await tripRepo.create({
      title: "Tokyo Exploration",
      startDate: "2027-09-10",
      endDate: "2027-09-20",
      totalBudget: 3500,
      createdBy: alice.id,
      participantIds: [alice.id, bob.id, alice.id],
    });

    expect(trip.participants.map((p) => p.username)).toEqual(["alice", "bob"]);
    expect(await tripRepo.findById("not-a-uuid")).toBeNull();
    expect(await tripRepo.findByParticipantId(alice.id)).toHaveLength(1);
    expect(await tripRepo.findByParticipantId(bob.id)).toHaveLength(1);
    expect(await tripRepo.findByParticipantId(carol.id)).toEqual([]);

    const e2 = await eventRepo.create({
      tripId: trip.id,
      title: "Shibuya Dinner",
      location: "Shibuya",
      date: "2027-09-12",
      estimatedCost: 120,
    });
    const e1 = await eventRepo.create({
      tripId: trip.id,
      title: "Asakusa Temple",
      location: "Taito",
      date: "2027-09-11",
      estimatedCost: 0,
    });

    const ordered = await eventRepo.findByTripId(trip.id);
    expect(ordered.map((e) => e.id)).toEqual([e1.id, e2.id]);
    expect(await eventRepo.findById("bad-uuid")).toBeNull();

    const updated = await eventRepo.addParticipants(e2.id, [alice.id, bob.id]);
    expect(updated.participants.map((p) => p.username)).toEqual(["alice", "bob"]);

    // Adding an already-present participant must be idempotent
    const repeat = await eventRepo.addParticipants(e2.id, [alice.id]);
    expect(repeat.participants.map((p) => p.username)).toEqual(["alice", "bob"]);
  });
});

describe("signed HttpOnly cookie session adapter", () => {
  it("signs, verifies, rejects tampered tokens/wrong secrets, and clears cookie", async () => {
    const secret = "super-secret-signing-key-with-at-least-32-chars";
    const store = new MemoryCookieStore();
    const { session } = createTestCookieSession(store, secret, true);

    await session.createSession({ id: "user-123", username: "alice" });
    const rawCookie = store.get(SESSION_COOKIE_NAME);
    expect(rawCookie).toBeTruthy();

    const cookieOpts = store.lastOptions.get(SESSION_COOKIE_NAME);
    expect(cookieOpts).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
    });

    expect(await session.getCurrentSession()).toEqual({
      id: "user-123",
      username: "alice",
    });

    // Tampered token rejected
    store.values.set(SESSION_COOKIE_NAME, `${rawCookie}tampered`);
    expect(await session.getCurrentSession()).toBeNull();

    // Token signed with different secret rejected
    const wrongSecretToken = await signSessionToken(
      { id: "user-123", username: "alice" },
      "another-different-secret-at-least-32-characters",
    );
    expect(await verifySessionToken(wrongSecretToken, secret)).toBeNull();

    // Clearing removes value and sets maxAge 0
    await session.clearSession();
    expect(store.get(SESSION_COOKIE_NAME)).toBeUndefined();
    expect(store.lastOptions.get(SESSION_COOKIE_NAME)?.maxAge).toBe(0);
  });
});
