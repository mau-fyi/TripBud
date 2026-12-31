import { describe, expect, it } from "vitest";
import {
  addEventParticipantsUseCase,
  createEventUseCase,
  createTripUseCase,
  getTripBudgetUseCase,
  listTripEventsUseCase,
  listUserBudgetsUseCase,
} from "@/application/use-cases";
import { ForbiddenError, NotFoundError, ValidationError } from "@/domain/errors";
import {
  InMemoryEventRepository,
  InMemoryFriendRepository,
  InMemoryTripRepository,
  InMemoryUserRepository,
} from "./fakes";

async function setup() {
  const userRepo = new InMemoryUserRepository();
  const friendRepo = new InMemoryFriendRepository(userRepo);
  const tripRepo = new InMemoryTripRepository(userRepo);
  const eventRepo = new InMemoryEventRepository(userRepo);

  const alice = await userRepo.create("alice");
  const bob = await userRepo.create("bob");
  const carol = await userRepo.create("carol");
  await friendRepo.addDirectFriendship(alice.id, bob.id);

  const trip = await createTripUseCase(
    { tripRepo, friendRepo },
    alice,
    {
      title: "Paris Adventure",
      startDate: "2027-08-15",
      endDate: "2027-08-22",
      totalBudget: 2000,
      participants: ["bob"],
    },
  );

  return { userRepo, friendRepo, tripRepo, eventRepo, alice, bob, carol, trip };
}

describe("event use-cases", () => {
  it("lists empty array when trip has no events and rejects non-participants", async () => {
    const deps = await setup();
    expect(await listTripEventsUseCase(deps, deps.alice, deps.trip.id)).toEqual(
      [],
    );
    await expect(
      listTripEventsUseCase(deps, deps.carol, deps.trip.id),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      listTripEventsUseCase(deps, deps.alice, "missing"),
    ).rejects.toThrow(NotFoundError);
  });

  it("creates events within trip date range and rejects out-of-range dates or non-participants", async () => {
    const deps = await setup();

    const created = await createEventUseCase(deps, deps.alice, deps.trip.id, {
      title: "Eiffel Tower",
      date: "2027-08-16",
      location: "Paris",
      estimatedCost: 100,
    });
    expect(created.title).toBe("Eiffel Tower");
    expect(created.participants).toEqual([]);

    await expect(
      createEventUseCase(deps, deps.alice, deps.trip.id, {
        title: "Too Early",
        date: "2027-08-14",
        location: "Paris",
        estimatedCost: 10,
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      createEventUseCase(deps, deps.alice, deps.trip.id, {
        title: "Too Late",
        date: "2027-08-23",
        location: "Paris",
        estimatedCost: 10,
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      createEventUseCase(deps, deps.carol, deps.trip.id, {
        title: "Unauthorized",
        date: "2027-08-16",
        location: "Paris",
        estimatedCost: 10,
      }),
    ).rejects.toThrow(ForbiddenError);
  });

  it("adds valid users to an event and reports partial failures cleanly", async () => {
    const deps = await setup();
    const event = await createEventUseCase(deps, deps.alice, deps.trip.id, {
      title: "Dinner",
      date: "2027-08-17",
      location: "Le Bistro",
      estimatedCost: 90,
    });

    const first = await addEventParticipantsUseCase(deps, deps.alice, event.id, {
      usernames: ["alice"],
    });
    expect(first).toEqual({
      associatedUsernames: ["alice"],
      associatedUserIds: [deps.alice.id],
      failedToAdd: [],
    });

    const partial = await addEventParticipantsUseCase(
      deps,
      deps.alice,
      event.id,
      {
        usernames: ["bob", "alice", "ghost", "bad!"],
      },
    );
    expect(partial.associatedUsernames).toEqual(["alice", "bob"]);
    expect(partial.associatedUserIds).toEqual([deps.alice.id, deps.bob.id]);
    expect(partial.failedToAdd).toHaveLength(3);
    expect(partial.failedToAdd.join(" | ")).toMatch(/already in list/i);
    expect(partial.failedToAdd.join(" | ")).toMatch(/not found/i);
    expect(partial.failedToAdd.join(" | ")).toMatch(/invalid username/i);

    await expect(
      addEventParticipantsUseCase(deps, deps.carol, event.id, {
        usernames: ["carol"],
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      addEventParticipantsUseCase(deps, deps.alice, "missing-event", {
        usernames: ["bob"],
      }),
    ).rejects.toThrow(NotFoundError);
  });
});

describe("budget use-cases", () => {
  it("returns 0 contribution for trip with no events and computes mixed splits accurately", async () => {
    const deps = await setup();

    const emptyBudget = await getTripBudgetUseCase(
      deps,
      deps.alice,
      deps.trip.id,
    );
    expect(emptyBudget).toEqual({
      tripId: deps.trip.id,
      title: "Paris Adventure",
      tripBudget: 2000,
      contribution: 0,
    });

    // Event A: unassigned -> split across alice + bob (100 / 2 = 50 each)
    await createEventUseCase(deps, deps.alice, deps.trip.id, {
      title: "Museum",
      date: "2027-08-16",
      location: "Louvre",
      estimatedCost: 100,
    });

    // Event B: assigned only to alice -> 90 for alice, 0 for bob
    const soloEvent = await createEventUseCase(deps, deps.alice, deps.trip.id, {
      title: "Opera",
      date: "2027-08-17",
      location: "Palais Garnier",
      estimatedCost: 90,
    });
    await addEventParticipantsUseCase(deps, deps.alice, soloEvent.id, {
      usernames: ["alice"],
    });

    const aliceBudget = await getTripBudgetUseCase(
      deps,
      deps.alice,
      deps.trip.id,
    );
    const bobBudget = await getTripBudgetUseCase(deps, deps.bob, deps.trip.id);

    expect(aliceBudget.contribution).toBe(140);
    expect(bobBudget.contribution).toBe(50);

    expect(await listUserBudgetsUseCase(deps, deps.alice)).toEqual([aliceBudget]);
    expect(await listUserBudgetsUseCase(deps, deps.carol)).toEqual([]);

    await expect(
      getTripBudgetUseCase(deps, deps.carol, deps.trip.id),
    ).rejects.toThrow(ForbiddenError);
  });
});
