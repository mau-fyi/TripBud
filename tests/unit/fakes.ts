import type {
  AuthSessionPort,
  CreateEventPersistenceInput,
  CreateTripPersistenceInput,
  EventRecord,
  EventRepository,
  SessionUser,
  TripRecord,
  TripRepository,
  UserRecord,
  UserRepository,
} from "@/application/ports";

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
