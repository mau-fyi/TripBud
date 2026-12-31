import { NextResponse } from "next/server";
import {
  getCurrentUserUseCase,
  getTripByIdUseCase,
} from "@/application/use-cases";
import { createRouteContext, mapErrorToResponse } from "@/app/api/_lib/http";

export async function GET(
  request: Request,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const { tripId } = await context.params;
    const trip = await getTripByIdUseCase(ctx.container, user, tripId);
    return NextResponse.json(trip, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
