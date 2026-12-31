import { NextResponse } from "next/server";
import {
  createEventUseCase,
  getCurrentUserUseCase,
  listTripEventsUseCase,
} from "@/application/use-cases";
import {
  createRouteContext,
  mapErrorToResponse,
  parseJsonBody,
} from "@/app/api/_lib/http";

export async function GET(
  request: Request,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const { tripId } = await context.params;
    const events = await listTripEventsUseCase(ctx.container, user, tripId);
    return NextResponse.json(events, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const { tripId } = await context.params;
    const body = await parseJsonBody(request);
    const event = await createEventUseCase(ctx.container, user, tripId, body);
    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
