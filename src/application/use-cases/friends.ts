import {
  friendSearchQuerySchema,
  sendFriendRequestInputSchema,
  type FriendDto,
  type FriendInviteLinkDto,
  type FriendInvitePreviewDto,
  type FriendRequestDto,
  type FriendRequestsListDto,
} from "@/contracts/friends";
import type {
  FriendListItemRecord,
  FriendRepository,
  FriendRequestRecord,
  SessionUser,
} from "@/application/ports";
import {
  buildInvitePath,
  ConflictError,
  ForbiddenError,
  generateInviteCode,
  NotFoundError,
  ValidationError,
} from "@/domain";

export interface FriendUseCaseDeps {
  friendRepo: FriendRepository;
}

export function toFriendDto(record: FriendListItemRecord): FriendDto {
  return {
    id: record.id,
    username: record.username,
    friendsSince: record.friendsSince.toISOString(),
  };
}

export function toFriendRequestDto(
  record: FriendRequestRecord,
): FriendRequestDto {
  return {
    id: record.id,
    requesterId: record.requesterId,
    requesterUsername: record.requesterUsername,
    recipientId: record.recipientId,
    recipientUsername: record.recipientUsername,
    status: record.status,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function getOrCreateInviteLinkUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
): Promise<FriendInviteLinkDto> {
  const existing = await deps.friendRepo.findInviteByUserId(currentUser.id);
  if (existing) {
    return {
      code: existing.code,
      invitePath: buildInvitePath(existing.code),
    };
  }

  const created = await deps.friendRepo.upsertInvite(
    currentUser.id,
    generateInviteCode(),
  );
  return {
    code: created.code,
    invitePath: buildInvitePath(created.code),
  };
}

export async function regenerateInviteLinkUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
): Promise<FriendInviteLinkDto> {
  const rotated = await deps.friendRepo.upsertInvite(
    currentUser.id,
    generateInviteCode(),
  );
  return {
    code: rotated.code,
    invitePath: buildInvitePath(rotated.code),
  };
}

export async function previewInviteCodeUseCase(
  deps: FriendUseCaseDeps,
  code: string,
): Promise<FriendInvitePreviewDto> {
  const trimmed = code.trim();
  if (!trimmed) {
    throw new NotFoundError("Invite link is invalid or expired.");
  }

  const invite = await deps.friendRepo.findInviteByCode(trimmed);
  if (!invite) {
    throw new NotFoundError("Invite link is invalid or expired.");
  }

  return {
    code: invite.code,
    inviterUsername: invite.username,
  };
}

export type PendingInviteResolution =
  | { status: "actionable"; preview: FriendInvitePreviewDto }
  | { status: "invalid" }
  | { status: "self"; inviterUsername: string }
  | { status: "already_friends"; inviterUsername: string }
  | { status: "already_pending"; inviterUsername: string };

export async function resolvePendingInviteForUserUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
  code: string,
): Promise<PendingInviteResolution> {
  const trimmed = code.trim();
  if (!trimmed) {
    return { status: "invalid" };
  }

  const invite = await deps.friendRepo.findInviteByCode(trimmed);
  if (!invite) {
    return { status: "invalid" };
  }

  if (invite.userId === currentUser.id) {
    return { status: "self", inviterUsername: invite.username };
  }

  if (await deps.friendRepo.areFriends(currentUser.id, invite.userId)) {
    return { status: "already_friends", inviterUsername: invite.username };
  }

  const pending = await deps.friendRepo.findPendingRequestBetween(
    currentUser.id,
    invite.userId,
  );
  if (pending) {
    return { status: "already_pending", inviterUsername: invite.username };
  }

  return {
    status: "actionable",
    preview: {
      code: invite.code,
      inviterUsername: invite.username,
    },
  };
}

export async function sendFriendRequestUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
  rawInput: unknown,
): Promise<FriendRequestDto> {
  const parsed = sendFriendRequestInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new ValidationError(
      firstIssue?.message ?? "Invalid invite code.",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  const invite = await deps.friendRepo.findInviteByCode(parsed.data.inviteCode);
  if (!invite) {
    throw new NotFoundError("Invite link is invalid or expired.");
  }

  if (invite.userId === currentUser.id) {
    throw new ValidationError("You cannot send a friend request to yourself.");
  }

  if (await deps.friendRepo.areFriends(currentUser.id, invite.userId)) {
    throw new ConflictError("You are already friends with this user.");
  }

  const existingPending = await deps.friendRepo.findPendingRequestBetween(
    currentUser.id,
    invite.userId,
  );
  if (existingPending) {
    throw new ConflictError(
      "A pending friend request already exists between you and this user.",
    );
  }

  const created = await deps.friendRepo.createRequest(
    currentUser.id,
    invite.userId,
  );
  return toFriendRequestDto(created);
}

export async function approveFriendRequestUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
  requestId: string,
): Promise<{ request: FriendRequestDto; friend: FriendDto }> {
  const existing = await deps.friendRepo.findRequestById(requestId);
  if (!existing) {
    throw new NotFoundError("Friend request not found.");
  }

  if (existing.recipientId !== currentUser.id) {
    throw new ForbiddenError(
      "Only the recipient can approve this friend request.",
    );
  }

  if (existing.status !== "pending") {
    throw new ConflictError("This friend request is no longer pending.");
  }

  const approved = await deps.friendRepo.approveRequestAndCreateFriendship(
    existing.id,
    existing.requesterId,
    existing.recipientId,
  );
  if (!approved) {
    throw new ConflictError("This friend request is no longer pending.");
  }

  return {
    request: toFriendRequestDto(approved.request),
    friend: {
      id: approved.request.requesterId,
      username: approved.request.requesterUsername,
      friendsSince: approved.friendsSince.toISOString(),
    },
  };
}

export async function declineFriendRequestUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
  requestId: string,
): Promise<{ request: FriendRequestDto }> {
  const existing = await deps.friendRepo.findRequestById(requestId);
  if (!existing) {
    throw new NotFoundError("Friend request not found.");
  }

  if (existing.recipientId !== currentUser.id) {
    throw new ForbiddenError(
      "Only the recipient can decline this friend request.",
    );
  }

  if (existing.status !== "pending") {
    throw new ConflictError("This friend request is no longer pending.");
  }

  const declined = await deps.friendRepo.updateRequestStatus(
    existing.id,
    "declined",
  );
  if (!declined) {
    throw new ConflictError("This friend request is no longer pending.");
  }

  return {
    request: toFriendRequestDto(declined),
  };
}

export async function listFriendsUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
  rawQuery?: string | null,
): Promise<FriendDto[]> {
  const parsed = friendSearchQuerySchema.safeParse({
    q: rawQuery ?? "",
  });
  if (!parsed.success) {
    throw new ValidationError("Invalid friend search query.");
  }

  const friends = await deps.friendRepo.listFriends(
    currentUser.id,
    parsed.data.q || undefined,
  );
  return friends.map(toFriendDto);
}

export async function listFriendRequestsUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
): Promise<FriendRequestsListDto> {
  const { incoming, outgoing } =
    await deps.friendRepo.listPendingRequestsForUser(currentUser.id);

  return {
    incoming: incoming.map(toFriendRequestDto),
    outgoing: outgoing.map(toFriendRequestDto),
  };
}

export async function removeFriendUseCase(
  deps: FriendUseCaseDeps,
  currentUser: SessionUser,
  friendUserId: string,
): Promise<{ ok: true }> {
  const removed = await deps.friendRepo.deleteFriendship(
    currentUser.id,
    friendUserId,
  );
  if (!removed) {
    throw new NotFoundError("Friendship not found.");
  }
  return { ok: true };
}
