import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ConflictError } from "@/domain/errors";
import { getBetterAuthForDb } from "@/infrastructure/auth/better-auth";
import { BetterAuthSessionAdapter } from "@/infrastructure/auth/better-auth-session";
import { createAppContainer } from "@/infrastructure/container";
import {
  resetGlobalDbForTests,
  setGlobalDbHandleForTests,
  type DbHandle,
} from "@/infrastructure/db/client";
import {
  createTestDbHandle,
  signupViaBetterAuth,
  truncateAllTables,
} from "./helpers";

describe("Drizzle repositories and BetterAuthSessionAdapter integration", () => {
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

  it("persists users with case-insensitive lookup, displayUsername preservation, and uniqueness", async () => {
    const auth = getBetterAuthForDb(handle.db);
    const session = new BetterAuthSessionAdapter(auth, new Headers());
    const { userRepo } = createAppContainer(handle.db, session);

    const alice = await userRepo.create("Alice_Dev");
    const bob = await userRepo.create("bob");

    expect(alice.username).toBe("Alice_Dev");
    expect(await userRepo.findById(alice.id)).toEqual(alice);
    expect(await userRepo.findByUsername("alice_dev")).toEqual(alice);
    expect(await userRepo.findById("not-a-uuid")).toBeNull();
    expect(
      await userRepo.findManyByUsernames(["ALICE_DEV", "bob", "ghost"]),
    ).toHaveLength(2);

    await expect(userRepo.create("alice_dev")).rejects.toThrow(ConflictError);
    expect(bob.username).toBe("bob");
  });

  it("persists trips with participant scoping and ordered event queries", async () => {
    const auth = getBetterAuthForDb(handle.db);
    const session = new BetterAuthSessionAdapter(auth, new Headers());
    const { userRepo, tripRepo, eventRepo } = createAppContainer(
      handle.db,
      session,
    );

    const alice = await userRepo.create("Alice");
    const bob = await userRepo.create("Bob");
    const carol = await userRepo.create("Carol");

    const trip = await tripRepo.create({
      title: "Tokyo Exploration",
      startDate: "2027-09-10",
      endDate: "2027-09-20",
      totalBudget: 3500,
      createdBy: alice.id,
      participantIds: [alice.id, bob.id, alice.id],
    });

    expect(trip.participants.map((p) => p.username)).toEqual(["Alice", "Bob"]);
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
    expect(updated.participants.map((p) => p.username)).toEqual(["Alice", "Bob"]);

    const repeat = await eventRepo.addParticipants(e2.id, [alice.id]);
    expect(repeat.participants.map((p) => p.username)).toEqual(["Alice", "Bob"]);
  });

  it("resolves active Better Auth sessions and revokes them on clearSession", async () => {
    const { response, cookie, user } = await signupViaBetterAuth("Alice_One", {
      ip: "10.0.0.10",
    });
    expect(response.status).toBe(200);
    expect(user?.id).toBeTruthy();

    const auth = getBetterAuthForDb(handle.db);
    const headers = new Headers({ cookie });
    const adapter = new BetterAuthSessionAdapter(auth, headers);

    expect(await adapter.getCurrentSession()).toEqual({
      id: user!.id,
      username: "Alice_One",
    });

    await adapter.clearSession();
    expect(await adapter.getCurrentSession()).toBeNull();
  });
});
