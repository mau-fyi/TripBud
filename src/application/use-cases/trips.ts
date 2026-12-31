import { createTripRequestSchema, type TripDto } from "@/contracts/trips";
import type {
  FriendRepository,
  SessionUser,
  TripRecord,
  TripRepository,
} from "@/application/ports";
import {
  assertValidUsername,
  ForbiddenError,
  NotFoundError,
  parseParticipantUsernames,
  ValidationError,
} from "@/domain";

export const NON_FRIEND_PARTICIPANT_ERROR =
  "All additional trip participants must be your accepted friends.";

export interface TripUseCaseDeps {
  tripRepo: TripRepository;
  friendRepo: FriendRepository;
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
  const creatorLower = currentUser.username.toLowerCase();
  const nonSelfUsernames = extraUsernames.filter(
    (username) => username.toLowerCase() !== creatorLower,
  );

  if (nonSelfUsernames.length > 0) {
    const acceptedFriends = await deps.friendRepo.listFriends(currentUser.id);
    const friendsByUsername = new Map(
      acceptedFriends.map((friend) => [friend.username.toLowerCase(), friend]),
    );

    for (const username of nonSelfUsernames) {
      const friend = friendsByUsername.get(username.toLowerCase());
      if (!friend) {
        throw new ValidationError(NON_FRIEND_PARTICIPANT_ERROR);
      }
      if (!seenIds.has(friend.id)) {
        seenIds.add(friend.id);
        participantIds.push(friend.id);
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
