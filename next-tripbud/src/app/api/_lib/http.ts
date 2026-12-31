import { NextResponse } from "next/server";
import type { ApiErrorEnvelope } from "@/contracts/errors";
import { DomainError, ValidationError } from "@/domain/errors";
import {
  CookieAuthSessionAdapter,
  type CookieStoreAdapter,
  type SessionCookieOptions,
} from "@/infrastructure/auth/cookie-session";
import { parseEnv } from "@/infrastructure/config/env";
import { createAppContainer, type AppContainer } from "@/infrastructure/container";
import { getDb } from "@/infrastructure/db/client";

interface PendingCookieMutation {
  name: string;
  value: string;
  options: SessionCookieOptions;
}

function parseCookieHeader(header: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!header) {
    return map;
  }
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) {
      continue;
    }
    const name = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!name) {
      continue;
    }
    try {
      map.set(name, decodeURIComponent(rawValue));
    } catch {
      map.set(name, rawValue);
    }
  }
  return map;
}

export interface RouteContext {
  container: AppContainer;
  applyCookies: <T>(response: NextResponse<T>) => NextResponse<T>;
}

export async function createRouteContext(
  request: Request,
): Promise<RouteContext> {
  const incomingCookies = parseCookieHeader(request.headers.get("cookie"));
  const mutations: PendingCookieMutation[] = [];

  const cookieStore: CookieStoreAdapter = {
    get(name) {
      return incomingCookies.get(name);
    },
    set(name, value, options) {
      incomingCookies.set(name, value);
      mutations.push({ name, value, options });
    },
    delete(name, options) {
      incomingCookies.delete(name);
      mutations.push({ name, value: "", options });
    },
  };

  const authSession = new CookieAuthSessionAdapter(cookieStore, parseEnv());
  const db = await getDb();
  const container = createAppContainer(db, authSession);

  return {
    container,
    applyCookies<T>(response: NextResponse<T>): NextResponse<T> {
      for (const mutation of mutations) {
        response.cookies.set(mutation.name, mutation.value, mutation.options);
      }
      return response;
    },
  };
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
