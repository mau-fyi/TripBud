import {
  addEventParticipantsRequestSchema,
  createEventRequestSchema,
  type AddEventParticipantsResponse,
  type EventDto,
} from "@/contracts/events";
import { usernameSchema } from "@/contracts/auth";
import type {
  EventRecord,
  EventRepository,
  SessionUser,
  TripRepository,
  UserRepository,
} from "@/application/ports";
import {
  ForbiddenError,
  isDateWithinRange,
  NotFoundError,
  ValidationError,
} from "@/domain";

export interface EventUseCaseDeps {
  tripRepo: TripRepository;
  eventRepo: EventRepository;
  userRepo: UserRepository;
}

export function toEventDto(record: EventRecord): EventDto {
  return {
    id: record.id,
    tripId: record.tripId,
    title: record.title,
    location: record.location,
    date: record.date,
    estimatedCost: record.estimatedCost,
    participants: record.participants.map((p) => ({
      id: p.id,
      username: p.username,
    })),
  };
}

export async function createEventUseCase(
  deps: Pick<EventUseCaseDeps, "tripRepo" | "eventRepo">,
  currentUser: SessionUser,
  tripId: string,
  rawInput: unknown,
): Promise<EventDto> {
  const trip = await deps.tripRepo.findById(tripId);
  if (!trip) {
    throw new NotFoundError("Trip not found.");
  }

  if (!trip.participants.some((p) => p.id === currentUser.id)) {
    throw new ForbiddenError("You are not a participant of this trip.");
  }

  const parsed = createEventRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new ValidationError(
      firstIssue?.message ?? "Invalid event input.",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  if (!isDateWithinRange(parsed.data.date, trip.startDate, trip.endDate)) {
    throw new ValidationError(
      `Event date must be within the trip dates (${trip.startDate} to ${trip.endDate}).`,
      {
        date: [
          `Event date must be between ${trip.startDate} and ${trip.endDate}.`,
        ],
      },
    );
  }

  const created = await deps.eventRepo.create({
    tripId: trip.id,
    title: parsed.data.title,
    location: parsed.data.location,
    date: parsed.data.date,
    estimatedCost: parsed.data.estimatedCost,
  });

  return toEventDto(created);
}

export async function listTripEventsUseCase(
  deps: Pick<EventUseCaseDeps, "tripRepo" | "eventRepo">,
  currentUser: SessionUser,
  tripId: string,
): Promise<EventDto[]> {
  const trip = await deps.tripRepo.findById(tripId);
  if (!trip) {
    throw new NotFoundError("Trip not found.");
  }

  if (!trip.participants.some((p) => p.id === currentUser.id)) {
    throw new ForbiddenError("You are not a participant of this trip.");
  }

  const events = await deps.eventRepo.findByTripId(trip.id);
  return events.map(toEventDto);
}

export async function addEventParticipantsUseCase(
  deps: EventUseCaseDeps,
  currentUser: SessionUser,
  eventId: string,
  rawInput: unknown,
): Promise<AddEventParticipantsResponse> {
  const event = await deps.eventRepo.findById(eventId);
  if (!event) {
    throw new NotFoundError("Event not found.");
  }

  const trip = await deps.tripRepo.findById(event.tripId);
  if (!trip) {
    throw new NotFoundError("Parent trip not found.");
  }

  if (!trip.participants.some((p) => p.id === currentUser.id)) {
    throw new ForbiddenError("You are not a participant of this trip.");
  }

  const parsed = addEventParticipantsRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new ValidationError(
      firstIssue?.message ?? "Invalid usernames input.",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  const existingUsernames = new Set(
    event.participants.map((p) => p.username.toLowerCase()),
  );
  const candidateValid: string[] = [];
  const failedToAdd: string[] = [];
  const seenCandidates = new Set<string>();

  for (const rawUsername of parsed.data.usernames) {
    const check = usernameSchema.safeParse(rawUsername);
    if (!check.success) {
      failedToAdd.push(
        `Invalid username "${rawUsername}": ${check.error.issues[0]?.message ?? "invalid format"}`,
      );
      continue;
    }

    const cleanUsername = check.data;
    const normalized = cleanUsername.toLowerCase();
    if (existingUsernames.has(normalized) || seenCandidates.has(normalized)) {
      failedToAdd.push(`User ${cleanUsername} already in list`);
      continue;
    }

    seenCandidates.add(normalized);
    candidateValid.push(cleanUsername);
  }

  const idsToAdd: string[] = [];
  if (candidateValid.length > 0) {
    const foundUsers = await deps.userRepo.findManyByUsernames(candidateValid);
    const byUsername = new Map(
      foundUsers.map((u) => [u.username.toLowerCase(), u]),
    );

    for (const username of candidateValid) {
      const user = byUsername.get(username.toLowerCase());
      if (!user) {
        failedToAdd.push(`User ${username} not found`);
        continue;
      }
      idsToAdd.push(user.id);
    }
  }

  const updated =
    idsToAdd.length > 0
      ? await deps.eventRepo.addParticipants(event.id, idsToAdd)
      : event;

  return {
    associatedUsernames: updated.participants.map((p) => p.username),
    associatedUserIds: updated.participants.map((p) => p.id),
    failedToAdd,
  };
}
