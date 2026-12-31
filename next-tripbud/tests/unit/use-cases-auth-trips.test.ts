import { describe, expect, it } from "vitest";
import {
  getCurrentUserUseCase,
  loginUseCase,
  logoutUseCase,
  signupUseCase,
} from "@/application/use-cases/auth";
import {
  createTripUseCase,
  getTripByIdUseCase,
  listUserTripsUseCase,
} from "@/application/use-cases/trips";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/domain/errors";
import {
  InMemoryAuthSession,
  InMemoryTripRepository,
  InMemoryUserRepository,
} from "./fakes";

function setup() {
  const userRepo = new InMemoryUserRepository();
  const tripRepo = new InMemoryTripRepository(userRepo);
  const authSession = new InMemoryAuthSession();
  return { userRepo, tripRepo, authSession };
}

describe("auth use-cases", () => {
  it("signs up a new user, sets session, and returns profile", async () => {
    const deps = setup();
    const res = await signupUseCase(deps, { username: "alice" });
    expect(res.user.username).toBe("alice");
    expect(await deps.authSession.getCurrentSession()).toEqual(res.user);
  });

  it("rejects duplicate signup with ConflictError without setting session", async () => {
    const deps = setup();
    await deps.userRepo.create("alice");
    await expect(signupUseCase(deps, { username: "alice" })).rejects.toThrow(
      ConflictError,
    );
    expect(await deps.authSession.getCurrentSession()).toBeNull();
  });

  it("rejects invalid usernames on signup and login with ValidationError", async () => {
    const deps = setup();
    await expect(signupUseCase(deps, { username: "bad!" })).rejects.toThrow(
      ValidationError,
    );
    await expect(loginUseCase(deps, { username: "" })).rejects.toThrow(
      ValidationError,
    );
  });

  it("logs in existing user, rejects unknown user, and clears session on logout", async () => {
    const deps = setup();
    const created = await deps.userRepo.create("bob");

    await expect(loginUseCase(deps, { username: "ghost" })).rejects.toThrow(
      NotFoundError,
    );

    const loggedIn = await loginUseCase(deps, { username: "bob" });
    expect(loggedIn.user).toEqual(created);
    expect(await getCurrentUserUseCase(deps)).toEqual({ user: created });

    await logoutUseCase(deps);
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

  it("deduplicates creator and repeated participants on trip creation", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("alice");
    const bob = await deps.userRepo.create("bob");

    const trip = await createTripUseCase(deps, alice, {
      title: "Paris",
      startDate: "2027-07-01",
      endDate: "2027-07-05",
      totalBudget: 2000,
      participants: "alice, bob, bob, alice",
    });

    expect(trip.participants).toEqual([alice, bob]);
  });

  it("rejects unknown or invalid participant usernames on trip creation", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("alice");

    await expect(
      createTripUseCase(deps, alice, {
        title: "Paris",
        startDate: "2027-07-01",
        endDate: "2027-07-05",
        totalBudget: 2000,
        participants: ["nobody"],
      }),
    ).rejects.toThrow(NotFoundError);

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
