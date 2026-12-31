import { NextResponse } from "next/server";
import {
  addEventParticipantsUseCase,
  getCurrentUserUseCase,
} from "@/application/use-cases";
import {
  createRouteContext,
  mapErrorToResponse,
  parseJsonBody,
} from "@/app/api/_lib/http";

export async function POST(
  request: Request,
  context: { params: Promise<{ eventId: string }> },
) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const { eventId } = await context.params;
    const body = await parseJsonBody(request);
    const result = await addEventParticipantsUseCase(
      ctx.container,
      user,
      eventId,
      body,
    );
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
