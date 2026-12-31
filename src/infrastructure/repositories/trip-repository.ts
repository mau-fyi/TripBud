import { asc, eq, inArray } from "drizzle-orm";
import type {
  CreateTripPersistenceInput,
  TripRecord,
  TripRepository,
  UserRecord,
} from "@/application/ports";
import type { AppDatabase } from "@/infrastructure/db/client";
import { tripParticipants, trips, users } from "@/infrastructure/db/schema";
import { isUuid } from "./utils";

export class DrizzleTripRepository implements TripRepository {
  constructor(private readonly db: AppDatabase) {}

  async create(input: CreateTripPersistenceInput): Promise<TripRecord> {
    const tripId = await this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(trips)
        .values({
          title: input.title,
          startDate: input.startDate,
          endDate: input.endDate,
          totalBudget: input.totalBudget,
          createdBy: input.createdBy,
        })
        .returning({ id: trips.id });

      if (!created) {
        throw new Error("Failed to create trip record.");
      }

      if (input.participantIds.length > 0) {
        await tx
          .insert(tripParticipants)
          .values(
            input.participantIds.map((userId) => ({
              tripId: created.id,
              userId,
            })),
          )
          .onConflictDoNothing();
      }

      return created.id;
    });

    const record = await this.findById(tripId);
    if (!record) {
      throw new Error("Created trip could not be reloaded.");
    }
    return record;
  }

  async findById(tripId: string): Promise<TripRecord | null> {
    if (!isUuid(tripId)) {
      return null;
    }

    const [tripRow] = await this.db
      .select()
      .from(trips)
      .where(eq(trips.id, tripId))
      .limit(1);

    if (!tripRow) {
      return null;
    }

    const participantRows = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(tripParticipants)
      .innerJoin(users, eq(tripParticipants.userId, users.id))
      .where(eq(tripParticipants.tripId, tripRow.id))
      .orderBy(asc(users.username));

    return {
      id: tripRow.id,
      title: tripRow.title,
      startDate: tripRow.startDate,
      endDate: tripRow.endDate,
      totalBudget: Number(tripRow.totalBudget),
      createdBy: tripRow.createdBy,
      participants: participantRows.map((row) => ({
        id: row.id,
        username: row.displayUsername ?? row.username,
      })),
    };
  }

  async findByParticipantId(userId: string): Promise<TripRecord[]> {
    if (!isUuid(userId)) {
      return [];
    }

    const memberships = await this.db
      .select({ tripId: tripParticipants.tripId })
      .from(tripParticipants)
      .where(eq(tripParticipants.userId, userId));

    const tripIds = memberships.map((m) => m.tripId);
    if (tripIds.length === 0) {
      return [];
    }

    const tripRows = await this.db
      .select()
      .from(trips)
      .where(inArray(trips.id, tripIds))
      .orderBy(asc(trips.createdAt), asc(trips.title));

    const allParticipants = await this.db
      .select({
        tripId: tripParticipants.tripId,
        id: users.id,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(tripParticipants)
      .innerJoin(users, eq(tripParticipants.userId, users.id))
      .where(inArray(tripParticipants.tripId, tripIds))
      .orderBy(asc(users.username));

    const participantsByTrip = new Map<string, UserRecord[]>();
    for (const row of allParticipants) {
      const list = participantsByTrip.get(row.tripId) ?? [];
      list.push({ id: row.id, username: row.displayUsername ?? row.username });
      participantsByTrip.set(row.tripId, list);
    }

    return tripRows.map((tripRow) => ({
      id: tripRow.id,
      title: tripRow.title,
      startDate: tripRow.startDate,
      endDate: tripRow.endDate,
      totalBudget: Number(tripRow.totalBudget),
      createdBy: tripRow.createdBy,
      participants: participantsByTrip.get(tripRow.id) ?? [],
    }));
  }
}
