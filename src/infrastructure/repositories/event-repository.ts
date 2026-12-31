import { asc, eq, inArray } from "drizzle-orm";
import type {
  CreateEventPersistenceInput,
  EventRecord,
  EventRepository,
  UserRecord,
} from "@/application/ports";
import type { AppDatabase } from "@/infrastructure/db/client";
import { eventParticipants, events, users } from "@/infrastructure/db/schema";
import { isUuid } from "./utils";

export class DrizzleEventRepository implements EventRepository {
  constructor(private readonly db: AppDatabase) {}

  async create(input: CreateEventPersistenceInput): Promise<EventRecord> {
    const [created] = await this.db
      .insert(events)
      .values({
        tripId: input.tripId,
        title: input.title,
        location: input.location,
        eventDate: input.date,
        estimatedCost: input.estimatedCost,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to create event record.");
    }

    return {
      id: created.id,
      tripId: created.tripId,
      title: created.title,
      location: created.location,
      date: created.eventDate,
      estimatedCost: Number(created.estimatedCost),
      participants: [],
    };
  }

  async findById(eventId: string): Promise<EventRecord | null> {
    if (!isUuid(eventId)) {
      return null;
    }

    const [eventRow] = await this.db
      .select()
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);

    if (!eventRow) {
      return null;
    }

    const participantRows = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(eventParticipants)
      .innerJoin(users, eq(eventParticipants.userId, users.id))
      .where(eq(eventParticipants.eventId, eventRow.id))
      .orderBy(asc(users.username));

    return {
      id: eventRow.id,
      tripId: eventRow.tripId,
      title: eventRow.title,
      location: eventRow.location,
      date: eventRow.eventDate,
      estimatedCost: Number(eventRow.estimatedCost),
      participants: participantRows.map((row) => ({
        id: row.id,
        username: row.displayUsername ?? row.username,
      })),
    };
  }

  async findByTripId(tripId: string): Promise<EventRecord[]> {
    if (!isUuid(tripId)) {
      return [];
    }

    const eventRows = await this.db
      .select()
      .from(events)
      .where(eq(events.tripId, tripId))
      .orderBy(asc(events.eventDate), asc(events.title));

    if (eventRows.length === 0) {
      return [];
    }

    const eventIds = eventRows.map((e) => e.id);
    const participantRows = await this.db
      .select({
        eventId: eventParticipants.eventId,
        id: users.id,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(eventParticipants)
      .innerJoin(users, eq(eventParticipants.userId, users.id))
      .where(inArray(eventParticipants.eventId, eventIds))
      .orderBy(asc(users.username));

    const participantsByEvent = new Map<string, UserRecord[]>();
    for (const row of participantRows) {
      const list = participantsByEvent.get(row.eventId) ?? [];
      list.push({ id: row.id, username: row.displayUsername ?? row.username });
      participantsByEvent.set(row.eventId, list);
    }

    return eventRows.map((eventRow) => ({
      id: eventRow.id,
      tripId: eventRow.tripId,
      title: eventRow.title,
      location: eventRow.location,
      date: eventRow.eventDate,
      estimatedCost: Number(eventRow.estimatedCost),
      participants: participantsByEvent.get(eventRow.id) ?? [],
    }));
  }

  async addParticipants(
    eventId: string,
    userIds: string[],
  ): Promise<EventRecord> {
    if (userIds.length > 0) {
      await this.db
        .insert(eventParticipants)
        .values(userIds.map((userId) => ({ eventId, userId })))
        .onConflictDoNothing();
    }

    const updated = await this.findById(eventId);
    if (!updated) {
      throw new Error(`Event ${eventId} could not be reloaded.`);
    }
    return updated;
  }
}
