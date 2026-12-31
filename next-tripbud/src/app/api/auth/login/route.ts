import { NextResponse } from "next/server";
import { loginUseCase } from "@/application/use-cases";
import {
  createRouteContext,
  mapErrorToResponse,
  parseJsonBody,
} from "@/app/api/_lib/http";

export async function POST(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const body = await parseJsonBody(request);
    const result = await loginUseCase(ctx.container, body);
    return ctx.applyCookies(NextResponse.json(result, { status: 200 }));
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
