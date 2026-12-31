import { NextResponse } from "next/server";
import { logoutUseCase } from "@/application/use-cases";
import { createRouteContext, mapErrorToResponse } from "@/app/api/_lib/http";

export async function POST(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    await logoutUseCase(ctx.container);
    return ctx.applyCookies(NextResponse.json({ ok: true }, { status: 200 }));
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
