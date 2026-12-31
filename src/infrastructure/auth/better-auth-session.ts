import { headers } from "next/headers";
import type { AuthSessionPort, SessionUser } from "@/application/ports";
import type { AppDatabase } from "@/infrastructure/db/client";
import { getBetterAuthForDb, type BetterAuthInstance } from "./better-auth";

export class BetterAuthSessionAdapter implements AuthSessionPort {
  constructor(
    private readonly auth: BetterAuthInstance,
    private readonly requestHeaders: Headers,
  ) {}

  async createSession(): Promise<void> {
    throw new Error(
      "Sessions are created exclusively through Better Auth credential endpoints.",
    );
  }

  async getCurrentSession(): Promise<SessionUser | null> {
    const result = await this.auth.api.getSession({
      headers: this.requestHeaders,
    });
    if (!result?.user) {
      return null;
    }

    const user = result.user as {
      id: string;
      name: string;
      username?: string | null;
      displayUsername?: string | null;
    };

    return {
      id: user.id,
      username: user.displayUsername ?? user.username ?? user.name,
    };
  }

  async clearSession(): Promise<void> {
    await this.auth.api.signOut({
      headers: this.requestHeaders,
    });
  }
}

export async function createNextBetterAuthSession(
  db: AppDatabase,
): Promise<AuthSessionPort> {
  const requestHeaders = await headers();
  const auth = getBetterAuthForDb(db);
  return new BetterAuthSessionAdapter(auth, new Headers(requestHeaders));
}
