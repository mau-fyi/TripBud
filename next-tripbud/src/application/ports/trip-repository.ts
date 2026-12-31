import type { UserRecord } from "./user-repository";

export interface TripRecord {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  totalBudget: number;
  createdBy: string;
  participants: UserRecord[];
}

export interface CreateTripPersistenceInput {
  title: string;
  startDate: string;
  endDate: string;
  totalBudget: number;
  createdBy: string;
  participantIds: string[];
}

export interface TripRepository {
  create(input: CreateTripPersistenceInput): Promise<TripRecord>;
  findById(tripId: string): Promise<TripRecord | null>;
  findByParticipantId(userId: string): Promise<TripRecord[]>;
}
