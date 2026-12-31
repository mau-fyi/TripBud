import type { FriendRequestStatus } from "@/contracts/friends";

export interface FriendInviteRecord {
  userId: string;
  username: string;
  code: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FriendRequestRecord {
  id: string;
  requesterId: string;
  requesterUsername: string;
  recipientId: string;
  recipientUsername: string;
  status: FriendRequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface FriendListItemRecord {
  id: string;
  username: string;
  friendsSince: Date;
}

export interface FriendRepository {
  findInviteByUserId(userId: string): Promise<FriendInviteRecord | null>;
  findInviteByCode(code: string): Promise<FriendInviteRecord | null>;
  upsertInvite(userId: string, code: string): Promise<FriendInviteRecord>;

  findRequestById(requestId: string): Promise<FriendRequestRecord | null>;
  findPendingRequestBetween(
    userIdA: string,
    userIdB: string,
  ): Promise<FriendRequestRecord | null>;
  createRequest(
    requesterId: string,
    recipientId: string,
  ): Promise<FriendRequestRecord>;
  updateRequestStatus(
    requestId: string,
    status: "approved" | "declined",
  ): Promise<FriendRequestRecord | null>;
  approveRequestAndCreateFriendship(
    requestId: string,
    userIdA: string,
    userIdB: string,
  ): Promise<{ request: FriendRequestRecord; friendsSince: Date } | null>;
  listPendingRequestsForUser(userId: string): Promise<{
    incoming: FriendRequestRecord[];
    outgoing: FriendRequestRecord[];
  }>;

  areFriends(userIdA: string, userIdB: string): Promise<boolean>;
  listFriends(userId: string, query?: string): Promise<FriendListItemRecord[]>;
  deleteFriendship(userIdA: string, userIdB: string): Promise<boolean>;
}
