import { SignJWT, jwtVerify } from "jose";
import type { AuthSessionPort, SessionUser } from "@/application/ports";
import { parseEnv, type AppEnv } from "@/infrastructure/config/env";

export const SESSION_COOKIE_NAME = "tripbud_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_ISSUER = "tripbud";

export interface SessionCookieOptions {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
}

export interface CookieStoreAdapter {
  get(name: string): string | undefined;
  set(name: string, value: string, options: SessionCookieOptions): void;
  delete(name: string, options: SessionCookieOptions): void;
}

function encodeSecret(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  user: SessionUser,
  secret: string,
): Promise<string> {
  return new SignJWT({ username: user.username })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(SESSION_ISSUER)
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(encodeSecret(secret));
}

export async function verifySessionToken(
  token: string,
  secret: string,
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, encodeSecret(secret), {
      algorithms: ["HS256"],
      issuer: SESSION_ISSUER,
    });

    if (
      typeof payload.sub !== "string" ||
      payload.sub.length === 0 ||
      typeof payload.username !== "string" ||
      payload.username.length === 0
    ) {
      return null;
    }

    return {
      id: payload.sub,
      username: payload.username,
    };
  } catch {
    return null;
  }
}

export function buildSessionCookieOptions(
  secure: boolean,
  maxAge: number = SESSION_MAX_AGE_SECONDS,
): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge,
  };
}

export class CookieAuthSessionAdapter implements AuthSessionPort {
  private readonly secret: string;
  private readonly secure: boolean;

  constructor(
    private readonly cookieStore: CookieStoreAdapter,
    env: Pick<AppEnv, "sessionSecret" | "sessionCookieSecure"> = parseEnv(),
  ) {
    this.secret = env.sessionSecret;
    this.secure = env.sessionCookieSecure;
  }

  async createSession(user: SessionUser): Promise<void> {
    const token = await signSessionToken(user, this.secret);
    this.cookieStore.set(
      SESSION_COOKIE_NAME,
      token,
      buildSessionCookieOptions(this.secure),
    );
  }

  async getCurrentSession(): Promise<SessionUser | null> {
    const token = this.cookieStore.get(SESSION_COOKIE_NAME);
    if (!token) {
      return null;
    }
    return verifySessionToken(token, this.secret);
  }

  async clearSession(): Promise<void> {
    this.cookieStore.delete(
      SESSION_COOKIE_NAME,
      buildSessionCookieOptions(this.secure, 0),
    );
  }
}
