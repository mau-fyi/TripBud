import { NextResponse } from "next/server";
import {
  getCurrentUserUseCase,
  getTripBudgetUseCase,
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
    const budget = await getTripBudgetUseCase(ctx.container, user, tripId);
    return NextResponse.json(budget, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
