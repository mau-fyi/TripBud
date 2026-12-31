import { NextResponse } from "next/server";
import type { ApiErrorEnvelope } from "@/contracts/errors";
import { DomainError, ValidationError } from "@/domain/errors";
import { getBetterAuthForDb } from "@/infrastructure/auth/better-auth";
import { BetterAuthSessionAdapter } from "@/infrastructure/auth/better-auth-session";
import { createAppContainer, type AppContainer } from "@/infrastructure/container";
import { getDb } from "@/infrastructure/db/client";

export interface RouteContext {
  container: AppContainer;
}

export async function createRouteContext(
  request: Request,
): Promise<RouteContext> {
  const db = await getDb();
  const auth = getBetterAuthForDb(db);
  const authSession = new BetterAuthSessionAdapter(
    auth,
    new Headers(request.headers),
  );
  const container = createAppContainer(db, authSession);

  return { container };
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
}

export function mapErrorToResponse(error: unknown): NextResponse<ApiErrorEnvelope> {
  if (error instanceof DomainError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.httpStatus },
    );
  }

  console.error("Unhandled API error:", error);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    },
    { status: 500 },
  );
}
