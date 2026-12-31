import { NextResponse } from "next/server";
import { previewInviteCodeUseCase } from "@/application/use-cases";
import { createRouteContext, mapErrorToResponse } from "@/app/api/_lib/http";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const ctx = await createRouteContext(request);
    const preview = await previewInviteCodeUseCase(ctx.container, code);
    return NextResponse.json(preview, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
