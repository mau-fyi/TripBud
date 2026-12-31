import { NextResponse } from "next/server";
import {
  getCurrentUserUseCase,
  listFriendRequestsUseCase,
  sendFriendRequestUseCase,
} from "@/application/use-cases";
import { PENDING_INVITE_COOKIE_NAME } from "@/contracts/friends";
import {
  createRouteContext,
  mapErrorToResponse,
  parseJsonBody,
} from "@/app/api/_lib/http";

export async function GET(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const lists = await listFriendRequestsUseCase(ctx.container, user);
    return NextResponse.json(lists, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const { user } = await getCurrentUserUseCase(ctx.container);
    const body = await parseJsonBody(request);
    const created = await sendFriendRequestUseCase(ctx.container, user, body);

    const response = NextResponse.json(created, { status: 201 });
    response.cookies.set(PENDING_INVITE_COOKIE_NAME, "", {
      path: "/",
      maxAge: 0,
      sameSite: "lax",
    });
    return response;
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
