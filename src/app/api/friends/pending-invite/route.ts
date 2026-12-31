import { NextResponse } from "next/server";
import { previewInviteCodeUseCase } from "@/application/use-cases";
import {
  PENDING_INVITE_COOKIE_NAME,
  PENDING_INVITE_MAX_AGE_SECONDS,
  sendFriendRequestInputSchema,
} from "@/contracts/friends";
import { ValidationError } from "@/domain";
import {
  createRouteContext,
  mapErrorToResponse,
  parseJsonBody,
} from "@/app/api/_lib/http";

export async function POST(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const body = await parseJsonBody(request);
    const parsed = sendFriendRequestInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invite code is required.");
    }

    const preview = await previewInviteCodeUseCase(
      ctx.container,
      parsed.data.inviteCode,
    );

    const response = NextResponse.json(preview, { status: 200 });
    response.cookies.set(PENDING_INVITE_COOKIE_NAME, preview.code, {
      path: "/",
      maxAge: PENDING_INVITE_MAX_AGE_SECONDS,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (error) {
    return mapErrorToResponse(error);
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(PENDING_INVITE_COOKIE_NAME, "", {
    path: "/",
    maxAge: 0,
    sameSite: "lax",
  });
  return response;
}
