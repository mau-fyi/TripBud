import { NextResponse } from "next/server";
import {
  getCurrentUserUseCase,
  listFriendsUseCase,
} from "@/application/use-cases";
import { createRouteContext, mapErrorToResponse } from "@/app/api/_lib/http";

export async function GET(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const url = new URL(request.url);
    const friends = await listFriendsUseCase(
      ctx.container,
      user,
      url.searchParams.get("q"),
    );
    return NextResponse.json(friends, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
