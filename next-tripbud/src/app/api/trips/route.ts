import { NextResponse } from "next/server";
import {
  createTripUseCase,
  getCurrentUserUseCase,
  listUserTripsUseCase,
} from "@/application/use-cases";
import {
  createRouteContext,
  mapErrorToResponse,
  parseJsonBody,
} from "@/app/api/_lib/http";

export async function GET(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const trips = await listUserTripsUseCase(ctx.container, user);
    return NextResponse.json(trips, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const body = await parseJsonBody(request);
    const trip = await createTripUseCase(ctx.container, user, body);
    return NextResponse.json(trip, { status: 201 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
