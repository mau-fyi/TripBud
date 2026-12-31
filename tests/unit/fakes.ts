import type {
  AuthSessionPort,
  CreateEventPersistenceInput,
  CreateTripPersistenceInput,
  EventRecord,
  EventRepository,
  FriendInviteRecord,
  FriendListItemRecord,
  FriendRepository,
  FriendRequestRecord,
  SessionUser,
  TripRecord,
  TripRepository,
  UserRecord,
  UserRepository,
} from "@/application/ports";
import { canonicalFriendPair } from "@/domain/friends";

export class InMemoryAuthSession implements AuthSessionPort {
  public current: SessionUser | null = null;

  async createSession(user: SessionUser): Promise<void> {
    this.current = { ...user };
  }

  async getCurrentSession(): Promise<SessionUser | null> {
    return this.current ? { ...this.current } : null;
  }

  async clearSession(): Promise<void> {
    this.current = null;
  }
}

export class InMemoryUserRepository implements UserRepository {
  private seq = 1;
  private users = new Map<string, UserRecord>();

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    const target = username.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.username.toLowerCase() === target) {
        return user;
      }
    }
    return null;
  }

  async findManyByUsernames(usernames: string[]): Promise<UserRecord[]> {
    const wanted = new Set(usernames.map((u) => u.trim().toLowerCase()));
    return Array.from(this.users.values()).filter((u) =>
      wanted.has(u.username.toLowerCase()),
    );
  }

  async create(username: string): Promise<UserRecord> {
    const record: UserRecord = { id: `user-${this.seq++}`, username };
    this.users.set(record.id, record);
    return record;
  }
}

export class InMemoryTripRepository implements TripRepository {
  private seq = 1;
  private trips = new Map<string, TripRecord>();

  constructor(private readonly userRepo: InMemoryUserRepository) {}

  async create(input: CreateTripPersistenceInput): Promise<TripRecord> {
    const participants: UserRecord[] = [];
    for (const id of input.participantIds) {
      const user = await this.userRepo.findById(id);
      if (user) {
        participants.push(user);
      }
    }
    const record: TripRecord = {
      id: `trip-${this.seq++}`,
      title: input.title,
      startDate: input.startDate,
      endDate: input.endDate,
      totalBudget: input.totalBudget,
      createdBy: input.createdBy,
      participants,
    };
    this.trips.set(record.id, record);
    return record;
  }

  async findById(tripId: string): Promise<TripRecord | null> {
    return this.trips.get(tripId) ?? null;
  }

  async findByParticipantId(userId: string): Promise<TripRecord[]> {
    return Array.from(this.trips.values()).filter((trip) =>
      trip.participants.some((p) => p.id === userId),
    );
  }
}

export class InMemoryEventRepository implements EventRepository {
  private seq = 1;
  private events = new Map<string, EventRecord>();

  constructor(private readonly userRepo: InMemoryUserRepository) {}

  async create(input: CreateEventPersistenceInput): Promise<EventRecord> {
    const record: EventRecord = {
      id: `event-${this.seq++}`,
      tripId: input.tripId,
      title: input.title,
      location: input.location,
      date: input.date,
      estimatedCost: input.estimatedCost,
      participants: [],
    };
    this.events.set(record.id, record);
    return record;
  }

  async findById(eventId: string): Promise<EventRecord | null> {
    return this.events.get(eventId) ?? null;
  }

  async findByTripId(tripId: string): Promise<EventRecord[]> {
    return Array.from(this.events.values()).filter((e) => e.tripId === tripId);
  }

  async addParticipants(
    eventId: string,
    userIds: string[],
  ): Promise<EventRecord> {
    const existing = this.events.get(eventId);
    if (!existing) {
      throw new Error(`Event ${eventId} not found`);
    }
    const seen = new Set(existing.participants.map((p) => p.id));
    const nextParticipants = [...existing.participants];
    for (const userId of userIds) {
      if (seen.has(userId)) {
        continue;
      }
      const user = await this.userRepo.findById(userId);
      if (user) {
        seen.add(user.id);
        nextParticipants.push(user);
      }
    }
    const updated: EventRecord = { ...existing, participants: nextParticipants };
    this.events.set(eventId, updated);
    return updated;
  }
}

export class InMemoryFriendRepository implements FriendRepository {
  private seq = 1;
  private invitesByUser = new Map<string, FriendInviteRecord>();
  private requests = new Map<string, FriendRequestRecord>();
  private friendships = new Map<string, { userAId: string; userBId: string; createdAt: Date }>();

  constructor(private readonly userRepo: InMemoryUserRepository) {}

  private friendshipKey(userIdA: string, userIdB: string): string {
    const [a, b] = canonicalFriendPair(userIdA, userIdB);
    return `${a}::${b}`;
  }

  async addDirectFriendship(userIdA: string, userIdB: string): Promise<void> {
    const [a, b] = canonicalFriendPair(userIdA, userIdB);
    this.friendships.set(`${a}::${b}`, {
      userAId: a,
      userBId: b,
      createdAt: new Date(),
    });
  }

  async findInviteByUserId(userId: string): Promise<FriendInviteRecord | null> {
    return this.invitesByUser.get(userId) ?? null;
  }

  async findInviteByCode(code: string): Promise<FriendInviteRecord | null> {
    const trimmed = code.trim();
    for (const invite of this.invitesByUser.values()) {
      if (invite.code === trimmed) {
        return invite;
      }
    }
    return null;
  }

  async upsertInvite(userId: string, code: string): Promise<FriendInviteRecord> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new Error(`User ${userId} not found`);
    }
    const existing = this.invitesByUser.get(userId);
    const now = new Date();
    const record: FriendInviteRecord = {
      userId,
      username: user.username,
      code,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.invitesByUser.set(userId, record);
    return record;
  }

  async findRequestById(requestId: string): Promise<FriendRequestRecord | null> {
    return this.requests.get(requestId) ?? null;
  }

  async findPendingRequestBetween(
    userIdA: string,
    userIdB: string,
  ): Promise<FriendRequestRecord | null> {
    for (const req of this.requests.values()) {
      if (req.status !== "pending") {
        continue;
      }
      const samePair =
        (req.requesterId === userIdA && req.recipientId === userIdB) ||
        (req.requesterId === userIdB && req.recipientId === userIdA);
      if (samePair) {
        return req;
      }
    }
    return null;
  }

  async createRequest(
    requesterId: string,
    recipientId: string,
  ): Promise<FriendRequestRecord> {
    const requester = await this.userRepo.findById(requesterId);
    const recipient = await this.userRepo.findById(recipientId);
    if (!requester || !recipient) {
      throw new Error("Requester or recipient missing");
    }
    const now = new Date();
    const record: FriendRequestRecord = {
      id: `req-${this.seq++}`,
      requesterId,
      requesterUsername: requester.username,
      recipientId,
      recipientUsername: recipient.username,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };
    this.requests.set(record.id, record);
    return record;
  }

  async updateRequestStatus(
    requestId: string,
    status: "approved" | "declined",
  ): Promise<FriendRequestRecord | null> {
    const existing = this.requests.get(requestId);
    if (!existing || existing.status !== "pending") {
      return null;
    }
    const updated: FriendRequestRecord = {
      ...existing,
      status,
      updatedAt: new Date(),
    };
    this.requests.set(requestId, updated);
    return updated;
  }

  async approveRequestAndCreateFriendship(
    requestId: string,
    userIdA: string,
    userIdB: string,
  ): Promise<{ request: FriendRequestRecord; friendsSince: Date } | null> {
    const updated = await this.updateRequestStatus(requestId, "approved");
    if (!updated) {
      return null;
    }
    const [a, b] = canonicalFriendPair(userIdA, userIdB);
    const key = `${a}::${b}`;
    const now = new Date();
    if (!this.friendships.has(key)) {
      this.friendships.set(key, { userAId: a, userBId: b, createdAt: now });
    }
    return {
      request: updated,
      friendsSince: this.friendships.get(key)!.createdAt,
    };
  }

  async listPendingRequestsForUser(userId: string): Promise<{
    incoming: FriendRequestRecord[];
    outgoing: FriendRequestRecord[];
  }> {
    const incoming: FriendRequestRecord[] = [];
    const outgoing: FriendRequestRecord[] = [];
    for (const req of this.requests.values()) {
      if (req.status !== "pending") {
        continue;
      }
      if (req.recipientId === userId) {
        incoming.push(req);
      } else if (req.requesterId === userId) {
        outgoing.push(req);
      }
    }
    return { incoming, outgoing };
  }

  async areFriends(userIdA: string, userIdB: string): Promise<boolean> {
    if (userIdA === userIdB) {
      return false;
    }
    return this.friendships.has(this.friendshipKey(userIdA, userIdB));
  }

  async listFriends(
    userId: string,
    query?: string,
  ): Promise<FriendListItemRecord[]> {
    const q = query?.trim().toLowerCase() ?? "";
    const list: FriendListItemRecord[] = [];
    for (const pair of this.friendships.values()) {
      const otherId =
        pair.userAId === userId
          ? pair.userBId
          : pair.userBId === userId
            ? pair.userAId
            : null;
      if (!otherId) {
        continue;
      }
      const other = await this.userRepo.findById(otherId);
      if (!other) {
        continue;
      }
      if (!q || other.username.toLowerCase().includes(q)) {
        list.push({
          id: other.id,
          username: other.username,
          friendsSince: pair.createdAt,
        });
      }
    }
    return list.sort((a, b) =>
      a.username.toLowerCase().localeCompare(b.username.toLowerCase()),
    );
  }

  async deleteFriendship(userIdA: string, userIdB: string): Promise<boolean> {
    if (userIdA === userIdB) {
      return false;
    }
    return this.friendships.delete(this.friendshipKey(userIdA, userIdB));
  }
}
