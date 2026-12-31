import { describe, expect, it } from "vitest";
import {
  addEventParticipantsRequestSchema,
  apiErrorEnvelopeSchema,
  budgetSummaryDtoSchema,
  calendarDateSchema,
  createEventRequestSchema,
  createTripRequestSchema,
  loginRequestSchema,
  signupRequestSchema,
  usernameSchema,
} from "@/contracts";

describe("auth contracts", () => {
  it("accepts valid usernames from 1 to 64 ASCII word characters", () => {
    expect(usernameSchema.parse("  alice_01  ")).toBe("alice_01");
    expect(usernameSchema.parse("a")).toBe("a");
    expect(usernameSchema.parse("A".repeat(64))).toBe("A".repeat(64));
  });

  it("rejects empty, whitespace-only, and >64 char usernames with length errors", () => {
    const empty = usernameSchema.safeParse("   ");
    expect(empty.success).toBe(false);
    if (!empty.success) {
      expect(empty.error.issues[0]?.message).toMatch(/between 1 and 64/i);
    }

    const tooLong = usernameSchema.safeParse("a".repeat(65));
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toMatch(/between 1 and 64/i);
    }
  });

  it("rejects usernames with spaces or symbols", () => {
    for (const invalid of ["alice!", "alice smith", "alice-1", "alice@x"]) {
      const res = signupRequestSchema.safeParse({ username: invalid });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toMatch(/improper characters/i);
      }
    }
  });

  it("parses login payloads identically to signup payloads", () => {
    expect(loginRequestSchema.parse({ username: "bob_99" })).toEqual({
      username: "bob_99",
    });
  });
});

describe("trip contracts", () => {
  it("accepts valid calendar dates and rejects impossible dates", () => {
    expect(calendarDateSchema.parse("2028-02-29")).toBe("2028-02-29");
    expect(calendarDateSchema.safeParse("2027-02-29").success).toBe(false);
    expect(calendarDateSchema.safeParse("2026-13-01").success).toBe(false);
    expect(calendarDateSchema.safeParse("08/15/2026").success).toBe(false);
  });

  it("accepts valid trip creation payload with array or string participants", () => {
    const arrayPayload = createTripRequestSchema.parse({
      title: "Paris Adventure",
      startDate: "2027-05-01",
      endDate: "2027-05-10",
      totalBudget: 2000,
      participants: ["bob", "carol"],
    });
    expect(arrayPayload.title).toBe("Paris Adventure");
    expect(arrayPayload.participants).toEqual(["bob", "carol"]);

    const stringPayload = createTripRequestSchema.parse({
      title: "Solo Trip",
      startDate: "2027-05-01",
      endDate: "2027-05-01",
      totalBudget: 0,
      participants: "",
    });
    expect(stringPayload.totalBudget).toBe(0);
  });

  it("rejects endDate before startDate, negative/non-finite budget, and blank/HTML title", () => {
    expect(
      createTripRequestSchema.safeParse({
        title: "Trip",
        startDate: "2027-05-10",
        endDate: "2027-05-01",
        totalBudget: 100,
      }).success,
    ).toBe(false);

    expect(
      createTripRequestSchema.safeParse({
        title: "Trip",
        startDate: "2027-05-01",
        endDate: "2027-05-10",
        totalBudget: -50,
      }).success,
    ).toBe(false);

    expect(
      createTripRequestSchema.safeParse({
        title: "Trip",
        startDate: "2027-05-01",
        endDate: "2027-05-10",
        totalBudget: Number.POSITIVE_INFINITY,
      }).success,
    ).toBe(false);

    expect(
      createTripRequestSchema.safeParse({
        title: "   ",
        startDate: "2027-05-01",
        endDate: "2027-05-10",
        totalBudget: 100,
      }).success,
    ).toBe(false);

    expect(
      createTripRequestSchema.safeParse({
        title: "<script>",
        startDate: "2027-05-01",
        endDate: "2027-05-10",
        totalBudget: 100,
      }).success,
    ).toBe(false);
  });
});

describe("event, budget, and error contracts", () => {
  it("validates event creation payloads and rejects negative cost or empty location", () => {
    expect(
      createEventRequestSchema.parse({
        title: "Louvre Visit",
        date: "2027-05-03",
        location: "Paris, France",
        estimatedCost: 75.5,
      }),
    ).toEqual({
      title: "Louvre Visit",
      date: "2027-05-03",
      location: "Paris, France",
      estimatedCost: 75.5,
    });

    expect(
      createEventRequestSchema.safeParse({
        title: "Louvre",
        date: "2027-05-03",
        location: "  ",
        estimatedCost: 20,
      }).success,
    ).toBe(false);

    expect(
      createEventRequestSchema.safeParse({
        title: "Louvre",
        date: "2027-05-03",
        location: "Paris",
        estimatedCost: -1,
      }).success,
    ).toBe(false);
  });

  it("normalizes addEventParticipants comma-separated or array input", () => {
    expect(
      addEventParticipantsRequestSchema.parse({ usernames: "alice, bob , " }),
    ).toEqual({ usernames: ["alice", "bob"] });

    expect(
      addEventParticipantsRequestSchema.safeParse({ usernames: [] }).success,
    ).toBe(false);
  });

  it("validates budget summary and error envelope schemas", () => {
    expect(
      budgetSummaryDtoSchema.parse({
        tripId: "trip-1",
        title: "Paris",
        tripBudget: 2000,
        contribution: 125,
      }),
    ).toBeTruthy();

    expect(
      apiErrorEnvelopeSchema.parse({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid input",
          details: { username: ["Required"] },
        },
      }),
    ).toBeTruthy();
  });
});
