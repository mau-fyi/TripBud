import type { BudgetSummaryDto } from "@/contracts/budget";
import type {
  EventRepository,
  SessionUser,
  TripRepository,
} from "@/application/ports";
import {
  calculateTripExpectedContribution,
  ForbiddenError,
  NotFoundError,
} from "@/domain";

export interface BudgetUseCaseDeps {
  tripRepo: TripRepository;
  eventRepo: EventRepository;
}

export async function getTripBudgetUseCase(
  deps: BudgetUseCaseDeps,
  currentUser: SessionUser,
  tripId: string,
): Promise<BudgetSummaryDto> {
  const trip = await deps.tripRepo.findById(tripId);
  if (!trip) {
    throw new NotFoundError("Trip not found.");
  }

  if (!trip.participants.some((p) => p.id === currentUser.id)) {
    throw new ForbiddenError("You are not a participant of this trip.");
  }

  const events = await deps.eventRepo.findByTripId(trip.id);
  const contribution = calculateTripExpectedContribution(
    events.map((event) => ({
      estimatedCost: event.estimatedCost,
      participantIds: event.participants.map((p) => p.id),
    })),
    currentUser.id,
    trip.participants.length,
  );

  return {
    tripId: trip.id,
    title: trip.title,
    tripBudget: trip.totalBudget,
    contribution,
  };
}

export async function listUserBudgetsUseCase(
  deps: BudgetUseCaseDeps,
  currentUser: SessionUser,
): Promise<BudgetSummaryDto[]> {
  const trips = await deps.tripRepo.findByParticipantId(currentUser.id);
  const summaries: BudgetSummaryDto[] = [];

  for (const trip of trips) {
    const events = await deps.eventRepo.findByTripId(trip.id);
    const contribution = calculateTripExpectedContribution(
      events.map((event) => ({
        estimatedCost: event.estimatedCost,
        participantIds: event.participants.map((p) => p.id),
      })),
      currentUser.id,
      trip.participants.length,
    );

    summaries.push({
      tripId: trip.id,
      title: trip.title,
      tripBudget: trip.totalBudget,
      contribution,
    });
  }

  return summaries;
}
