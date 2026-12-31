import { NextResponse } from "next/server";
import {
  approveFriendRequestUseCase,
  getCurrentUserUseCase,
} from "@/application/use-cases";
import { createRouteContext, mapErrorToResponse } from "@/app/api/_lib/http";

export async function POST(
  request: Request,
  context: { params: Promise<{ requestId: string }> },
) {
  try {
    const { requestId } = await context.params;
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const result = await approveFriendRequestUseCase(
      ctx.container,
      user,
      requestId,
    );
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
