import { NextResponse } from "next/server";
import {
  getCurrentUserUseCase,
  removeFriendUseCase,
} from "@/application/use-cases";
import { createRouteContext, mapErrorToResponse } from "@/app/api/_lib/http";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ friendUserId: string }> },
) {
  try {
    const { friendUserId } = await context.params;
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const result = await removeFriendUseCase(ctx.container, user, friendUserId);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
