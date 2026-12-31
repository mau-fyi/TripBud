import { createTripRequestSchema, type TripDto } from "@/contracts/trips";
import type {
  SessionUser,
  TripRecord,
  TripRepository,
  UserRepository,
} from "@/application/ports";
import {
  assertValidUsername,
  ForbiddenError,
  NotFoundError,
  parseParticipantUsernames,
  ValidationError,
} from "@/domain";

export interface TripUseCaseDeps {
  tripRepo: TripRepository;
  userRepo: UserRepository;
}

export function toTripDto(record: TripRecord): TripDto {
  return {
    id: record.id,
    title: record.title,
    startDate: record.startDate,
    endDate: record.endDate,
    totalBudget: record.totalBudget,
    participants: record.participants.map((p) => ({
      id: p.id,
      username: p.username,
    })),
  };
}

export async function createTripUseCase(
  deps: TripUseCaseDeps,
  currentUser: SessionUser,
  rawInput: unknown,
): Promise<TripDto> {
  const parsed = createTripRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new ValidationError(
      firstIssue?.message ?? "Invalid trip input.",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  const extraUsernames = parseParticipantUsernames(parsed.data.participants);
  for (const username of extraUsernames) {
    assertValidUsername(username);
  }

  const participantIds: string[] = [currentUser.id];
  const seenIds = new Set<string>([currentUser.id]);

  if (extraUsernames.length > 0) {
    const foundUsers = await deps.userRepo.findManyByUsernames(extraUsernames);
    const byUsername = new Map(
      foundUsers.map((u) => [u.username.toLowerCase(), u]),
    );

    for (const username of extraUsernames) {
      const found = byUsername.get(username.toLowerCase());
      if (!found) {
        throw new NotFoundError(`User ${username} not found.`);
      }
      if (!seenIds.has(found.id)) {
        seenIds.add(found.id);
        participantIds.push(found.id);
      }
    }
  }

  const created = await deps.tripRepo.create({
    title: parsed.data.title,
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
    totalBudget: parsed.data.totalBudget,
    createdBy: currentUser.id,
    participantIds,
  });

  return toTripDto(created);
}

export async function listUserTripsUseCase(
  deps: Pick<TripUseCaseDeps, "tripRepo">,
  currentUser: SessionUser,
): Promise<TripDto[]> {
  const trips = await deps.tripRepo.findByParticipantId(currentUser.id);
  return trips.map(toTripDto);
}

export async function getTripByIdUseCase(
  deps: Pick<TripUseCaseDeps, "tripRepo">,
  currentUser: SessionUser,
  tripId: string,
): Promise<TripDto> {
  const trip = await deps.tripRepo.findById(tripId);
  if (!trip) {
    throw new NotFoundError("Trip not found.");
  }

  const isParticipant = trip.participants.some((p) => p.id === currentUser.id);
  if (!isParticipant) {
    throw new ForbiddenError("You are not a participant of this trip.");
  }

  return toTripDto(trip);
}
