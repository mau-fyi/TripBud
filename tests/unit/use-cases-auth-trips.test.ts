import { describe, expect, it } from "vitest";
import {
  getCurrentUserUseCase,
  getOptionalCurrentUserUseCase,
  logoutUseCase,
} from "@/application/use-cases/auth";
import {
  createTripUseCase,
  getTripByIdUseCase,
  listUserTripsUseCase,
  NON_FRIEND_PARTICIPANT_ERROR,
} from "@/application/use-cases/trips";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/domain/errors";
import {
  InMemoryAuthSession,
  InMemoryFriendRepository,
  InMemoryTripRepository,
  InMemoryUserRepository,
} from "./fakes";

function setup() {
  const userRepo = new InMemoryUserRepository();
  const friendRepo = new InMemoryFriendRepository(userRepo);
  const tripRepo = new InMemoryTripRepository(userRepo);
  const authSession = new InMemoryAuthSession();
  return { userRepo, friendRepo, tripRepo, authSession };
}

describe("auth session use-cases", () => {
  it("resolves active user session and clears session on logout", async () => {
    const deps = setup();
    const bob = await deps.userRepo.create("bob");
    await deps.authSession.createSession(bob);

    expect(await getCurrentUserUseCase(deps)).toEqual({ user: bob });
    expect(await getOptionalCurrentUserUseCase(deps)).toEqual(bob);

    await logoutUseCase(deps);
    expect(await getOptionalCurrentUserUseCase(deps)).toBeNull();
    await expect(getCurrentUserUseCase(deps)).rejects.toThrow(UnauthorizedError);
  });

  it("rejects stale session when user no longer exists", async () => {
    const deps = setup();
    await deps.authSession.createSession({ id: "deleted-id", username: "gone" });
    await expect(getCurrentUserUseCase(deps)).rejects.toThrow(UnauthorizedError);
  });
});

describe("trip use-cases", () => {
  it("creates a solo trip when participants are blank and auto-includes creator", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("alice");

    const trip = await createTripUseCase(deps, alice, {
      title: "Solo Kyoto",
      startDate: "2027-06-01",
      endDate: "2027-06-10",
      totalBudget: 1500,
      participants: "",
    });

    expect(trip.participants).toEqual([alice]);
    expect(await listUserTripsUseCase(deps, alice)).toHaveLength(1);
  });

  it("deduplicates creator and repeated accepted friends case-insensitively on trip creation", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("Alice");
    const bob = await deps.userRepo.create("Bob");
    await deps.friendRepo.addDirectFriendship(alice.id, bob.id);

    const trip = await createTripUseCase(deps, alice, {
      title: "Paris",
      startDate: "2027-07-01",
      endDate: "2027-07-05",
      totalBudget: 2000,
      participants: "alice, bob, BOB, Alice",
    });

    expect(trip.participants).toEqual([alice, bob]);
  });

  it("rejects unknown, non-friend, and pending-request usernames with identical non-enumerating ValidationError", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("alice");
    await deps.userRepo.create("stranger");
    const pendingFriend = await deps.userRepo.create("pendingPal");
    await deps.friendRepo.createRequest(pendingFriend.id, alice.id);

    const captureError = async (participants: string[]) => {
      try {
        await createTripUseCase(deps, alice, {
          title: "Paris",
          startDate: "2027-07-01",
          endDate: "2027-07-05",
          totalBudget: 2000,
          participants,
        });
        return null;
      } catch (error) {
        return error;
      }
    };

    const unknownErr = await captureError(["nobody"]);
    const strangerErr = await captureError(["stranger"]);
    const pendingErr = await captureError(["pendingPal"]);

    expect(unknownErr).toBeInstanceOf(ValidationError);
    expect(strangerErr).toBeInstanceOf(ValidationError);
    expect(pendingErr).toBeInstanceOf(ValidationError);
    expect((unknownErr as ValidationError).message).toBe(
      NON_FRIEND_PARTICIPANT_ERROR,
    );
    expect((strangerErr as ValidationError).message).toBe(
      (unknownErr as ValidationError).message,
    );
    expect((pendingErr as ValidationError).message).toBe(
      (unknownErr as ValidationError).message,
    );

    await expect(
      createTripUseCase(deps, alice, {
        title: "Paris",
        startDate: "2027-07-01",
        endDate: "2027-07-05",
        totalBudget: 2000,
        participants: ["bad user!"],
      }),
    ).rejects.toThrow(ValidationError);
  });

  it("enforces participant authorization on getTripById and scopes listUserTrips", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("alice");
    const bob = await deps.userRepo.create("bob");
    const carol = await deps.userRepo.create("carol");
    await deps.friendRepo.addDirectFriendship(alice.id, bob.id);

    const trip = await createTripUseCase(deps, alice, {
      title: "Rome",
      startDate: "2027-08-01",
      endDate: "2027-08-05",
      totalBudget: 1800,
      participants: ["bob"],
    });

    expect((await getTripByIdUseCase(deps, bob, trip.id)).id).toBe(trip.id);
    await expect(getTripByIdUseCase(deps, carol, trip.id)).rejects.toThrow(
      ForbiddenError,
    );
    await expect(getTripByIdUseCase(deps, alice, "missing-id")).rejects.toThrow(
      NotFoundError,
    );
    expect(await listUserTripsUseCase(deps, carol)).toEqual([]);
  });
});
