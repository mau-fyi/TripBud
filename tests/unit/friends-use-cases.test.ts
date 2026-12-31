import { describe, expect, it } from "vitest";
import {
  approveFriendRequestUseCase,
  declineFriendRequestUseCase,
  getOrCreateInviteLinkUseCase,
  listFriendRequestsUseCase,
  listFriendsUseCase,
  previewInviteCodeUseCase,
  regenerateInviteLinkUseCase,
  removeFriendUseCase,
  resolvePendingInviteForUserUseCase,
  sendFriendRequestUseCase,
} from "@/application/use-cases/friends";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/domain/errors";
import { InMemoryFriendRepository, InMemoryUserRepository } from "./fakes";

function setup() {
  const userRepo = new InMemoryUserRepository();
  const friendRepo = new InMemoryFriendRepository(userRepo);
  return { userRepo, friendRepo };
}

describe("friends use-cases", () => {
  it("generates, retrieves, previews, and regenerates opaque invite links", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("Alice");

    const first = await getOrCreateInviteLinkUseCase(deps, alice);
    expect(first.code).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(first.invitePath).toBe(`/invite/${first.code}`);

    // Subsequent retrieval returns the same code
    const same = await getOrCreateInviteLinkUseCase(deps, alice);
    expect(same.code).toBe(first.code);

    // Public preview returns only code + inviterUsername
    const preview = await previewInviteCodeUseCase(deps, first.code);
    expect(preview).toEqual({ code: first.code, inviterUsername: "Alice" });

    // Regenerating rotates code and invalidates old code
    const rotated = await regenerateInviteLinkUseCase(deps, alice);
    expect(rotated.code).not.toBe(first.code);
    await expect(previewInviteCodeUseCase(deps, first.code)).rejects.toThrow(
      NotFoundError,
    );
    expect(await previewInviteCodeUseCase(deps, rotated.code)).toEqual({
      code: rotated.code,
      inviterUsername: "Alice",
    });
  });

  it("requires explicit mutual approval and enforces 400/403/404/409 guards", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("Alice");
    const bob = await deps.userRepo.create("Bob");
    const carol = await deps.userRepo.create("Carol");

    const aliceLink = await getOrCreateInviteLinkUseCase(deps, alice);
    const bobLink = await getOrCreateInviteLinkUseCase(deps, bob);

    // Invalid code -> 404
    await expect(
      sendFriendRequestUseCase(deps, bob, { inviteCode: "nonexistent" }),
    ).rejects.toThrow(NotFoundError);

    // Self-invite -> 400
    await expect(
      sendFriendRequestUseCase(deps, alice, { inviteCode: aliceLink.code }),
    ).rejects.toThrow(ValidationError);

    // Bob sends request to Alice -> 201 pending, not yet friends
    const req = await sendFriendRequestUseCase(deps, bob, {
      inviteCode: aliceLink.code,
    });
    expect(req.status).toBe("pending");
    expect(await listFriendsUseCase(deps, alice)).toEqual([]);
    expect(await listFriendsUseCase(deps, bob)).toEqual([]);

    // Duplicate same-direction or reverse-direction pending request -> 409
    await expect(
      sendFriendRequestUseCase(deps, bob, { inviteCode: aliceLink.code }),
    ).rejects.toThrow(ConflictError);
    await expect(
      sendFriendRequestUseCase(deps, alice, { inviteCode: bobLink.code }),
    ).rejects.toThrow(ConflictError);

    // Non-recipient (requester Bob or third-party Carol) cannot approve or decline -> 403
    await expect(
      approveFriendRequestUseCase(deps, bob, req.id),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      approveFriendRequestUseCase(deps, carol, req.id),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      declineFriendRequestUseCase(deps, bob, req.id),
    ).rejects.toThrow(ForbiddenError);

    // Pending requests list splits incoming vs outgoing cleanly
    const aliceLists = await listFriendRequestsUseCase(deps, alice);
    expect(aliceLists.incoming).toHaveLength(1);
    expect(aliceLists.outgoing).toHaveLength(0);

    const bobLists = await listFriendRequestsUseCase(deps, bob);
    expect(bobLists.incoming).toHaveLength(0);
    expect(bobLists.outgoing).toHaveLength(1);

    // Alice approves -> symmetric friendship active
    const approved = await approveFriendRequestUseCase(deps, alice, req.id);
    expect(approved.request.status).toBe("approved");
    expect(approved.friend.username).toBe("Bob");

    expect((await listFriendsUseCase(deps, alice)).map((f) => f.username)).toEqual([
      "Bob",
    ]);
    expect((await listFriendsUseCase(deps, bob)).map((f) => f.username)).toEqual([
      "Alice",
    ]);

    // Already friends -> 409 on new request, 409 on double-approve
    await expect(
      sendFriendRequestUseCase(deps, bob, { inviteCode: aliceLink.code }),
    ).rejects.toThrow(ConflictError);
    await expect(
      approveFriendRequestUseCase(deps, alice, req.id),
    ).rejects.toThrow(ConflictError);

    // Search filtering is case-insensitive and scoped to accepted friends
    expect(
      (await listFriendsUseCase(deps, alice, "BO")).map((f) => f.username),
    ).toEqual(["Bob"]);
    expect(await listFriendsUseCase(deps, alice, "carol")).toEqual([]);

    // Removal revokes friendship symmetrically
    await expect(removeFriendUseCase(deps, alice, bob.id)).resolves.toEqual({
      ok: true,
    });
    expect(await listFriendsUseCase(deps, alice)).toEqual([]);
    expect(await listFriendsUseCase(deps, bob)).toEqual([]);
    await expect(removeFriendUseCase(deps, bob, alice.id)).rejects.toThrow(
      NotFoundError,
    );
  });

  it("declines incoming requests without creating a friendship and resolves pending invite states", async () => {
    const deps = setup();
    const alice = await deps.userRepo.create("Alice");
    const bob = await deps.userRepo.create("Bob");
    const aliceLink = await getOrCreateInviteLinkUseCase(deps, alice);

    expect(
      await resolvePendingInviteForUserUseCase(deps, alice, aliceLink.code),
    ).toEqual({ status: "self", inviterUsername: "Alice" });
    expect(
      await resolvePendingInviteForUserUseCase(deps, bob, "missing"),
    ).toEqual({ status: "invalid" });
    expect(
      await resolvePendingInviteForUserUseCase(deps, bob, aliceLink.code),
    ).toEqual({
      status: "actionable",
      preview: { code: aliceLink.code, inviterUsername: "Alice" },
    });

    const req = await sendFriendRequestUseCase(deps, bob, {
      inviteCode: aliceLink.code,
    });
    expect(
      await resolvePendingInviteForUserUseCase(deps, bob, aliceLink.code),
    ).toEqual({ status: "already_pending", inviterUsername: "Alice" });

    const declined = await declineFriendRequestUseCase(deps, alice, req.id);
    expect(declined.request.status).toBe("declined");
    expect(await listFriendsUseCase(deps, alice)).toEqual([]);
    expect(await listFriendsUseCase(deps, bob)).toEqual([]);

    // After declining, invite can be resolved again if re-sent later
    expect(
      await resolvePendingInviteForUserUseCase(deps, bob, aliceLink.code),
    ).toEqual({
      status: "actionable",
      preview: { code: aliceLink.code, inviterUsername: "Alice" },
    });
  });
});
