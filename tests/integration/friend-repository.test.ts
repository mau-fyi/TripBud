import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/infrastructure/db/client";
import {
  DrizzleFriendRepository,
  DrizzleUserRepository,
} from "@/infrastructure/repositories";
import { createTestDbHandle, truncateAllTables } from "./helpers";

describe("DrizzleFriendRepository (PGlite)", () => {
  let handle: DbHandle;
  let userRepo: DrizzleUserRepository;
  let friendRepo: DrizzleFriendRepository;

  beforeAll(async () => {
    handle = await createTestDbHandle();
    userRepo = new DrizzleUserRepository(handle.db);
    friendRepo = new DrizzleFriendRepository(handle.db);
  });

  beforeEach(async () => {
    await truncateAllTables(handle);
  });

  afterAll(async () => {
    await handle.close();
  });

  it("creates, resolves, and regenerates opaque invite codes while invalidating old codes", async () => {
    const alice = await userRepo.create("Alice");

    expect(await friendRepo.findInviteByUserId(alice.id)).toBeNull();
    expect(await friendRepo.findInviteByCode("missing-code")).toBeNull();

    const first = await friendRepo.upsertInvite(alice.id, "code_first_123456");
    expect(first.userId).toBe(alice.id);
    expect(first.username).toBe("Alice");
    expect(first.code).toBe("code_first_123456");

    const byCode = await friendRepo.findInviteByCode("code_first_123456");
    expect(byCode?.userId).toBe(alice.id);

    const rotated = await friendRepo.upsertInvite(
      alice.id,
      "code_rotated_7890",
    );
    expect(rotated.code).toBe("code_rotated_7890");
    expect(await friendRepo.findInviteByCode("code_first_123456")).toBeNull();
    expect(
      (await friendRepo.findInviteByCode("code_rotated_7890"))?.userId,
    ).toBe(alice.id);
  });

  it("manages friend request lifecycle, canonical symmetric friendships, search filtering, and removal", async () => {
    const alice = await userRepo.create("Alice");
    const bob = await userRepo.create("BobBuilder");
    const carol = await userRepo.create("Carol");

    // Bob sends request to Alice
    const request = await friendRepo.createRequest(bob.id, alice.id);
    expect(request.status).toBe("pending");
    expect(request.requesterUsername).toBe("BobBuilder");
    expect(request.recipientUsername).toBe("Alice");

    // Bidirectional pending lookup finds it from both sides
    expect(
      (await friendRepo.findPendingRequestBetween(alice.id, bob.id))?.id,
    ).toBe(request.id);
    expect(
      (await friendRepo.findPendingRequestBetween(bob.id, alice.id))?.id,
    ).toBe(request.id);

    // Incoming vs outgoing lists
    const aliceReqs = await friendRepo.listPendingRequestsForUser(alice.id);
    expect(aliceReqs.incoming).toHaveLength(1);
    expect(aliceReqs.outgoing).toHaveLength(0);

    const bobReqs = await friendRepo.listPendingRequestsForUser(bob.id);
    expect(bobReqs.incoming).toHaveLength(0);
    expect(bobReqs.outgoing).toHaveLength(1);

    // Not friends until approved
    expect(await friendRepo.areFriends(alice.id, bob.id)).toBe(false);

    // Approve atomically creates symmetric friendship
    const approved = await friendRepo.approveRequestAndCreateFriendship(
      request.id,
      alice.id,
      bob.id,
    );
    expect(approved?.request.status).toBe("approved");
    expect(await friendRepo.areFriends(alice.id, bob.id)).toBe(true);
    expect(await friendRepo.areFriends(bob.id, alice.id)).toBe(true);

    // Approving an already-approved request returns null
    expect(
      await friendRepo.approveRequestAndCreateFriendship(
        request.id,
        alice.id,
        bob.id,
      ),
    ).toBeNull();

    // Carol sends request to Alice and Alice declines
    const carolReq = await friendRepo.createRequest(carol.id, alice.id);
    const declined = await friendRepo.updateRequestStatus(
      carolReq.id,
      "declined",
    );
    expect(declined?.status).toBe("declined");
    expect(await friendRepo.areFriends(alice.id, carol.id)).toBe(false);

    // Case-insensitive search returns only matching accepted friends
    const allAliceFriends = await friendRepo.listFriends(alice.id);
    expect(allAliceFriends.map((f) => f.username)).toEqual(["BobBuilder"]);

    const bobMatch = await friendRepo.listFriends(alice.id, "build");
    expect(bobMatch.map((f) => f.username)).toEqual(["BobBuilder"]);

    const noMatch = await friendRepo.listFriends(alice.id, "carol");
    expect(noMatch).toEqual([]);

    // Symmetric deletion removes friendship for both users
    expect(await friendRepo.deleteFriendship(bob.id, alice.id)).toBe(true);
    expect(await friendRepo.deleteFriendship(alice.id, bob.id)).toBe(false);
    expect(await friendRepo.areFriends(alice.id, bob.id)).toBe(false);
    expect(await friendRepo.listFriends(alice.id)).toEqual([]);
    expect(await friendRepo.listFriends(bob.id)).toEqual([]);
  });

  it("handles invalid non-UUID IDs cleanly without throwing", async () => {
    expect(await friendRepo.findInviteByUserId("not-a-uuid")).toBeNull();
    expect(await friendRepo.findRequestById("not-a-uuid")).toBeNull();
    expect(await friendRepo.areFriends("not-a-uuid", "also-bad")).toBe(false);
    expect(await friendRepo.listFriends("not-a-uuid")).toEqual([]);
    expect(await friendRepo.deleteFriendship("not-a-uuid", "also-bad")).toBe(
      false,
    );
  });
});
