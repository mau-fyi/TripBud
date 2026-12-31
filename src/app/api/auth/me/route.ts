import { NextResponse } from "next/server";
import { getCurrentUserUseCase } from "@/application/use-cases";
import { createRouteContext, mapErrorToResponse } from "@/app/api/_lib/http";

export async function GET(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const result = await getCurrentUserUseCase(ctx.container);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
