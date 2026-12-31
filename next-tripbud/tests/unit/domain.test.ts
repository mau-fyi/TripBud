import { describe, expect, it } from "vitest";
import {
  assertValidUsername,
  calculateEventUserShare,
  calculateTripExpectedContribution,
  ConflictError,
  ForbiddenError,
  formatCalendarDateForDisplay,
  getTodayCalendarDate,
  isDateRangeValid,
  isDateWithinRange,
  NotFoundError,
  parseParticipantUsernames,
  partitionValidUsernames,
  UnauthorizedError,
  ValidationError,
} from "@/domain";

describe("domain errors", () => {
  it("constructs typed errors with expected codes and HTTP statuses", () => {
    const val = new ValidationError("Bad input", { title: ["Required"] });
    expect(val.code).toBe("VALIDATION_ERROR");
    expect(val.httpStatus).toBe(400);
    expect(val.details).toEqual({ title: ["Required"] });

    expect(new UnauthorizedError().httpStatus).toBe(401);
    expect(new ForbiddenError().httpStatus).toBe(403);
    expect(new NotFoundError("Missing").httpStatus).toBe(404);
    expect(new ConflictError("Exists").httpStatus).toBe(409);
  });
});

describe("domain date helpers", () => {
  it("validates trip date ordering and rejects invalid dates", () => {
    expect(isDateRangeValid("2027-05-01", "2027-05-10")).toBe(true);
    expect(isDateRangeValid("2027-05-01", "2027-05-01")).toBe(true);
    expect(isDateRangeValid("2027-05-10", "2027-05-01")).toBe(false);
    expect(isDateRangeValid("2027-02-30", "2027-05-01")).toBe(false);
    expect(isDateRangeValid("2027-05-01", "invalid")).toBe(false);
  });

  it("checks inclusive event date bounds within trip range", () => {
    expect(isDateWithinRange("2027-05-01", "2027-05-01", "2027-05-10")).toBe(true);
    expect(isDateWithinRange("2027-05-10", "2027-05-01", "2027-05-10")).toBe(true);
    expect(isDateWithinRange("2027-05-05", "2027-05-01", "2027-05-10")).toBe(true);
    expect(isDateWithinRange("2027-04-30", "2027-05-01", "2027-05-10")).toBe(false);
    expect(isDateWithinRange("2027-05-11", "2027-05-01", "2027-05-10")).toBe(false);
    expect(isDateWithinRange("bad", "2027-05-01", "2027-05-10")).toBe(false);
  });

  it("formats calendar dates deterministically without timezone drift", () => {
    expect(formatCalendarDateForDisplay("2025-08-15")).toBe("Fri Aug 15 2025");
    expect(formatCalendarDateForDisplay("2026-01-05")).toBe("Mon Jan 05 2026");
    expect(formatCalendarDateForDisplay("not-a-date")).toBe("not-a-date");
  });

  it("formats today as YYYY-MM-DD", () => {
    expect(getTodayCalendarDate(new Date(2027, 0, 9))).toBe("2027-01-09");
    expect(getTodayCalendarDate(new Date(2027, 11, 25))).toBe("2027-12-25");
  });
});

describe("domain participant validation helpers", () => {
  it("parses and deduplicates comma-separated strings, arrays, and empty inputs", () => {
    expect(parseParticipantUsernames(undefined)).toEqual([]);
    expect(parseParticipantUsernames("")).toEqual([]);
    expect(parseParticipantUsernames("  ,  ")).toEqual([]);
    expect(parseParticipantUsernames("alice, bob, alice,  carol ")).toEqual([
      "alice",
      "bob",
      "carol",
    ]);
    expect(parseParticipantUsernames([" alice ", "", "bob", "alice"])).toEqual([
      "alice",
      "bob",
    ]);
  });

  it("asserts valid usernames and throws ValidationError on invalid ones", () => {
    expect(assertValidUsername(" alice_1 ")).toBe("alice_1");
    expect(() => assertValidUsername("bad name!")).toThrow(ValidationError);
  });

  it("partitions valid and invalid usernames cleanly", () => {
    const result = partitionValidUsernames(["alice", "bad!", "bob_2", ""]);
    expect(result.valid).toEqual(["alice", "bob_2"]);
    expect(result.invalid).toHaveLength(2);
    expect(result.invalid[0]?.username).toBe("bad!");
    expect(result.invalid[1]?.username).toBe("");
  });
});

describe("domain event-based budget calculation", () => {
  it("returns 0 when trip has no events", () => {
    expect(calculateTripExpectedContribution([], "u1", 2)).toBe(0);
  });

  it("returns 0 when tripParticipantCount is 0 for unassigned event", () => {
    expect(
      calculateEventUserShare({ estimatedCost: 100, participantIds: [] }, "u1", 0),
    ).toBe(0);
  });

  it("splits unassigned events equally across all trip participants", () => {
    const contribution = calculateTripExpectedContribution(
      [
        { estimatedCost: 200, participantIds: [] },
        { estimatedCost: 100, participantIds: [] },
      ],
      "u1",
      4,
    );
    expect(contribution).toBe(75);
  });

  it("splits assigned events only among assigned users and gives 0 to excluded users", () => {
    const events = [{ estimatedCost: 120, participantIds: ["alice", "bob"] }];
    expect(calculateTripExpectedContribution(events, "alice", 4)).toBe(60);
    expect(calculateTripExpectedContribution(events, "bob", 4)).toBe(60);
    expect(calculateTripExpectedContribution(events, "carol", 4)).toBe(0);
    expect(calculateTripExpectedContribution(events, "dave", 4)).toBe(0);
  });

  it("sums mixed shared and targeted events accurately with clean rounding", () => {
    const events = [
      { estimatedCost: 100, participantIds: [] },
      { estimatedCost: 90, participantIds: ["alice"] },
    ];
    expect(calculateTripExpectedContribution(events, "alice", 2)).toBe(140);
    expect(calculateTripExpectedContribution(events, "bob", 2)).toBe(50);

    const fractional = [{ estimatedCost: 100, participantIds: [] }];
    expect(calculateTripExpectedContribution(fractional, "alice", 3)).toBe(33.33);
  });
});
