import { NextResponse } from "next/server";
import { signupUseCase } from "@/application/use-cases";
import {
  createRouteContext,
  mapErrorToResponse,
  parseJsonBody,
} from "@/app/api/_lib/http";

export async function POST(request: Request) {
  try {
    const ctx = await createRouteContext(request);
    const body = await parseJsonBody(request);
    const result = await signupUseCase(ctx.container, body);
    return ctx.applyCookies(NextResponse.json(result, { status: 201 }));
  } catch (error) {
    return mapErrorToResponse(error);
  }
}
