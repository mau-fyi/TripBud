import type { UserRecord } from "./user-repository";

export interface EventRecord {
  id: string;
  tripId: string;
  title: string;
  location: string;
  date: string;
  estimatedCost: number;
  participants: UserRecord[];
}

export interface CreateEventPersistenceInput {
  tripId: string;
  title: string;
  location: string;
  date: string;
  estimatedCost: number;
}

export interface EventRepository {
  create(input: CreateEventPersistenceInput): Promise<EventRecord>;
  findById(eventId: string): Promise<EventRecord | null>;
  findByTripId(tripId: string): Promise<EventRecord[]>;
  addParticipants(eventId: string, userIds: string[]): Promise<EventRecord>;
}
