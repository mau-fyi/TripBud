import { and, asc, desc, eq, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type {
  FriendInviteRecord,
  FriendListItemRecord,
  FriendRepository,
  FriendRequestRecord,
} from "@/application/ports";
import type { FriendRequestStatus } from "@/contracts/friends";
import { canonicalFriendPair } from "@/domain/friends";
import type { AppDatabase } from "@/infrastructure/db/client";
import {
  friendInvites,
  friendRequests,
  friendships,
  users,
} from "@/infrastructure/db/schema";
import { isUuid } from "./utils";

function resolveDisplayUsername(
  username: string,
  displayUsername: string | null,
): string {
  return displayUsername ?? username;
}

export class DrizzleFriendRepository implements FriendRepository {
  constructor(private readonly db: AppDatabase) {}

  async findInviteByUserId(userId: string): Promise<FriendInviteRecord | null> {
    if (!isUuid(userId)) {
      return null;
    }

    const [row] = await this.db
      .select({
        userId: friendInvites.userId,
        code: friendInvites.code,
        createdAt: friendInvites.createdAt,
        updatedAt: friendInvites.updatedAt,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(friendInvites)
      .innerJoin(users, eq(friendInvites.userId, users.id))
      .where(eq(friendInvites.userId, userId))
      .limit(1);

    if (!row) {
      return null;
    }

    return {
      userId: row.userId,
      username: resolveDisplayUsername(row.username, row.displayUsername),
      code: row.code,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async findInviteByCode(code: string): Promise<FriendInviteRecord | null> {
    const trimmed = code.trim();
    if (!trimmed) {
      return null;
    }

    const [row] = await this.db
      .select({
        userId: friendInvites.userId,
        code: friendInvites.code,
        createdAt: friendInvites.createdAt,
        updatedAt: friendInvites.updatedAt,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(friendInvites)
      .innerJoin(users, eq(friendInvites.userId, users.id))
      .where(eq(friendInvites.code, trimmed))
      .limit(1);

    if (!row) {
      return null;
    }

    return {
      userId: row.userId,
      username: resolveDisplayUsername(row.username, row.displayUsername),
      code: row.code,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async upsertInvite(userId: string, code: string): Promise<FriendInviteRecord> {
    const now = new Date();
    await this.db
      .insert(friendInvites)
      .values({
        userId,
        code,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: friendInvites.userId,
        set: {
          code,
          updatedAt: now,
        },
      });

    const record = await this.findInviteByUserId(userId);
    if (!record) {
      throw new Error("Upserted friend invite could not be reloaded.");
    }
    return record;
  }

  async findRequestById(requestId: string): Promise<FriendRequestRecord | null> {
    if (!isUuid(requestId)) {
      return null;
    }

    const requesterUser = alias(users, "requester_user");
    const recipientUser = alias(users, "recipient_user");

    const [row] = await this.db
      .select({
        id: friendRequests.id,
        requesterId: friendRequests.requesterId,
        requesterUsername: requesterUser.username,
        requesterDisplayUsername: requesterUser.displayUsername,
        recipientId: friendRequests.recipientId,
        recipientUsername: recipientUser.username,
        recipientDisplayUsername: recipientUser.displayUsername,
        status: friendRequests.status,
        createdAt: friendRequests.createdAt,
        updatedAt: friendRequests.updatedAt,
      })
      .from(friendRequests)
      .innerJoin(requesterUser, eq(friendRequests.requesterId, requesterUser.id))
      .innerJoin(recipientUser, eq(friendRequests.recipientId, recipientUser.id))
      .where(eq(friendRequests.id, requestId))
      .limit(1);

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      requesterId: row.requesterId,
      requesterUsername: resolveDisplayUsername(
        row.requesterUsername,
        row.requesterDisplayUsername,
      ),
      recipientId: row.recipientId,
      recipientUsername: resolveDisplayUsername(
        row.recipientUsername,
        row.recipientDisplayUsername,
      ),
      status: row.status as FriendRequestStatus,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async findPendingRequestBetween(
    userIdA: string,
    userIdB: string,
  ): Promise<FriendRequestRecord | null> {
    if (!isUuid(userIdA) || !isUuid(userIdB)) {
      return null;
    }

    const [row] = await this.db
      .select({ id: friendRequests.id })
      .from(friendRequests)
      .where(
        and(
          eq(friendRequests.status, "pending"),
          or(
            and(
              eq(friendRequests.requesterId, userIdA),
              eq(friendRequests.recipientId, userIdB),
            ),
            and(
              eq(friendRequests.requesterId, userIdB),
              eq(friendRequests.recipientId, userIdA),
            ),
          ),
        ),
      )
      .limit(1);

    if (!row) {
      return null;
    }

    return this.findRequestById(row.id);
  }

  async createRequest(
    requesterId: string,
    recipientId: string,
  ): Promise<FriendRequestRecord> {
    const [created] = await this.db
      .insert(friendRequests)
      .values({
        requesterId,
        recipientId,
        status: "pending",
      })
      .returning({ id: friendRequests.id });

    if (!created) {
      throw new Error("Failed to create friend request.");
    }

    const record = await this.findRequestById(created.id);
    if (!record) {
      throw new Error("Created friend request could not be reloaded.");
    }
    return record;
  }

  async updateRequestStatus(
    requestId: string,
    status: "approved" | "declined",
  ): Promise<FriendRequestRecord | null> {
    if (!isUuid(requestId)) {
      return null;
    }

    const [updated] = await this.db
      .update(friendRequests)
      .set({ status, updatedAt: new Date() })
      .where(
        and(
          eq(friendRequests.id, requestId),
          eq(friendRequests.status, "pending"),
        ),
      )
      .returning({ id: friendRequests.id });

    if (!updated) {
      return null;
    }

    return this.findRequestById(updated.id);
  }

  async approveRequestAndCreateFriendship(
    requestId: string,
    userIdA: string,
    userIdB: string,
  ): Promise<{ request: FriendRequestRecord; friendsSince: Date } | null> {
    if (!isUuid(requestId) || !isUuid(userIdA) || !isUuid(userIdB)) {
      return null;
    }

    const [canonicalA, canonicalB] = canonicalFriendPair(userIdA, userIdB);
    const now = new Date();

    const approvedId = await this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(friendRequests)
        .set({ status: "approved", updatedAt: now })
        .where(
          and(
            eq(friendRequests.id, requestId),
            eq(friendRequests.status, "pending"),
          ),
        )
        .returning({ id: friendRequests.id });

      if (!updated) {
        return null;
      }

      await tx
        .insert(friendships)
        .values({
          userAId: canonicalA,
          userBId: canonicalB,
          createdAt: now,
        })
        .onConflictDoNothing();

      return updated.id;
    });

    if (!approvedId) {
      return null;
    }

    const [friendshipRow] = await this.db
      .select({ createdAt: friendships.createdAt })
      .from(friendships)
      .where(
        and(
          eq(friendships.userAId, canonicalA),
          eq(friendships.userBId, canonicalB),
        ),
      )
      .limit(1);

    const request = await this.findRequestById(approvedId);
    if (!request) {
      return null;
    }

    return {
      request,
      friendsSince: friendshipRow?.createdAt ?? now,
    };
  }

  async listPendingRequestsForUser(userId: string): Promise<{
    incoming: FriendRequestRecord[];
    outgoing: FriendRequestRecord[];
  }> {
    if (!isUuid(userId)) {
      return { incoming: [], outgoing: [] };
    }

    const requesterUser = alias(users, "requester_user");
    const recipientUser = alias(users, "recipient_user");

    const rows = await this.db
      .select({
        id: friendRequests.id,
        requesterId: friendRequests.requesterId,
        requesterUsername: requesterUser.username,
        requesterDisplayUsername: requesterUser.displayUsername,
        recipientId: friendRequests.recipientId,
        recipientUsername: recipientUser.username,
        recipientDisplayUsername: recipientUser.displayUsername,
        status: friendRequests.status,
        createdAt: friendRequests.createdAt,
        updatedAt: friendRequests.updatedAt,
      })
      .from(friendRequests)
      .innerJoin(requesterUser, eq(friendRequests.requesterId, requesterUser.id))
      .innerJoin(recipientUser, eq(friendRequests.recipientId, recipientUser.id))
      .where(
        and(
          eq(friendRequests.status, "pending"),
          or(
            eq(friendRequests.recipientId, userId),
            eq(friendRequests.requesterId, userId),
          ),
        ),
      )
      .orderBy(desc(friendRequests.createdAt));

    const incoming: FriendRequestRecord[] = [];
    const outgoing: FriendRequestRecord[] = [];

    for (const row of rows) {
      const mapped: FriendRequestRecord = {
        id: row.id,
        requesterId: row.requesterId,
        requesterUsername: resolveDisplayUsername(
          row.requesterUsername,
          row.requesterDisplayUsername,
        ),
        recipientId: row.recipientId,
        recipientUsername: resolveDisplayUsername(
          row.recipientUsername,
          row.recipientDisplayUsername,
        ),
        status: row.status as FriendRequestStatus,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
      if (row.recipientId === userId) {
        incoming.push(mapped);
      } else {
        outgoing.push(mapped);
      }
    }

    return { incoming, outgoing };
  }

  async areFriends(userIdA: string, userIdB: string): Promise<boolean> {
    if (!isUuid(userIdA) || !isUuid(userIdB) || userIdA === userIdB) {
      return false;
    }

    const [canonicalA, canonicalB] = canonicalFriendPair(userIdA, userIdB);
    const [row] = await this.db
      .select({ userAId: friendships.userAId })
      .from(friendships)
      .where(
        and(
          eq(friendships.userAId, canonicalA),
          eq(friendships.userBId, canonicalB),
        ),
      )
      .limit(1);

    return Boolean(row);
  }

  async listFriends(
    userId: string,
    query?: string,
  ): Promise<FriendListItemRecord[]> {
    if (!isUuid(userId)) {
      return [];
    }

    const userA = alias(users, "friend_user_a");
    const userB = alias(users, "friend_user_b");

    const rows = await this.db
      .select({
        userAId: friendships.userAId,
        userAUsername: userA.username,
        userADisplayUsername: userA.displayUsername,
        userBId: friendships.userBId,
        userBUsername: userB.username,
        userBDisplayUsername: userB.displayUsername,
        createdAt: friendships.createdAt,
      })
      .from(friendships)
      .innerJoin(userA, eq(friendships.userAId, userA.id))
      .innerJoin(userB, eq(friendships.userBId, userB.id))
      .where(
        or(eq(friendships.userAId, userId), eq(friendships.userBId, userId)),
      )
      .orderBy(asc(friendships.createdAt));

    const normalizedQuery = query?.trim().toLowerCase() ?? "";

    const items: FriendListItemRecord[] = rows.map((row) => {
      if (row.userAId === userId) {
        return {
          id: row.userBId,
          username: resolveDisplayUsername(
            row.userBUsername,
            row.userBDisplayUsername,
          ),
          friendsSince: row.createdAt,
        };
      }
      return {
        id: row.userAId,
        username: resolveDisplayUsername(
          row.userAUsername,
          row.userADisplayUsername,
        ),
        friendsSince: row.createdAt,
      };
    });

    const filtered = normalizedQuery
      ? items.filter((item) =>
          item.username.toLowerCase().includes(normalizedQuery),
        )
      : items;

    return filtered.sort((a, b) =>
      a.username.toLowerCase().localeCompare(b.username.toLowerCase()),
    );
  }

  async deleteFriendship(userIdA: string, userIdB: string): Promise<boolean> {
    if (!isUuid(userIdA) || !isUuid(userIdB) || userIdA === userIdB) {
      return false;
    }

    const [canonicalA, canonicalB] = canonicalFriendPair(userIdA, userIdB);
    const deleted = await this.db
      .delete(friendships)
      .where(
        and(
          eq(friendships.userAId, canonicalA),
          eq(friendships.userBId, canonicalB),
        ),
      )
      .returning({ userAId: friendships.userAId });

    return deleted.length > 0;
  }
}
