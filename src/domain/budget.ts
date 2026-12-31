export interface EventCostInput {
  estimatedCost: number;
  participantIds: string[];
}

export function calculateEventUserShare(
  event: EventCostInput,
  userId: string,
  tripParticipantCount: number,
): number {
  if (event.participantIds.length === 0) {
    if (tripParticipantCount <= 0) {
      return 0;
    }
    return event.estimatedCost / tripParticipantCount;
  }

  if (!event.participantIds.includes(userId)) {
    return 0;
  }

  return event.estimatedCost / event.participantIds.length;
}

export function calculateTripExpectedContribution(
  events: EventCostInput[],
  userId: string,
  tripParticipantCount: number,
): number {
  if (events.length === 0) {
    return 0;
  }

  let total = 0;
  for (const event of events) {
    total += calculateEventUserShare(event, userId, tripParticipantCount);
  }

  return Math.round((total + Number.EPSILON) * 100) / 100;
}
