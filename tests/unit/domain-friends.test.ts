import { describe, expect, it } from "vitest";
import {
  buildInvitePath,
  canonicalFriendPair,
  generateInviteCode,
  ValidationError,
} from "@/domain";

describe("friends domain helpers", () => {
  it("orders user IDs canonically and symmetrically", () => {
    const idA = "00000000-0000-4000-8000-000000000001";
    const idB = "00000000-0000-4000-8000-000000000002";

    expect(canonicalFriendPair(idA, idB)).toEqual([idA, idB]);
    expect(canonicalFriendPair(idB, idA)).toEqual([idA, idB]);
  });

  it("rejects self-pairs and blank user IDs", () => {
    const id = "00000000-0000-4000-8000-000000000001";

    expect(() => canonicalFriendPair(id, id)).toThrow(ValidationError);
    expect(() => canonicalFriendPair("", id)).toThrow(ValidationError);
    expect(() => canonicalFriendPair(id, "   ")).toThrow(ValidationError);
  });

  it("generates high-entropy URL-safe opaque invite codes", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 100; i += 1) {
      const code = generateInviteCode();
      expect(code).toMatch(/^[A-Za-z0-9_-]{22}$/);
      codes.add(code);
    }
    expect(codes.size).toBe(100);
  });

  it("builds invite paths safely", () => {
    expect(buildInvitePath("abc_123-XYZ")).toBe("/invite/abc_123-XYZ");
  });
});
