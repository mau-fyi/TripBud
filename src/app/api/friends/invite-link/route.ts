import { NextResponse } from "next/server";
import {
  getCurrentUserUseCase,
  getOrCreateInviteLinkUseCase,
} from "@/application/use-cases";
import { createRouteContext, mapErrorToResponse } from "@/app/api/_lib/http";

export async function GET(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const link = await getOrCreateInviteLinkUseCase(ctx.container, user);
    return NextResponse.json(link, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
