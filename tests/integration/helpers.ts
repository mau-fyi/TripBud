import { sql } from "drizzle-orm";
import { POST as betterAuthPost } from "@/app/api/auth/[...all]/route";
import { canonicalFriendPair } from "@/domain/friends";
import { parseEnv } from "@/infrastructure/config/env";
import { createDbHandle, type DbHandle } from "@/infrastructure/db/client";
import { friendships } from "@/infrastructure/db/schema";

export const TEST_PASSWORD = "StrongPassword123!";
export const TEST_ORIGIN = "http://localhost:3000";

export async function createTestDbHandle(): Promise<DbHandle> {
  const handle = createDbHandle(parseEnv());
  await handle.migrate();
  await truncateAllTables(handle);
  return handle;
}

export async function truncateAllTables(handle: DbHandle): Promise<void> {
  await handle.db.execute(sql`
    TRUNCATE TABLE
      friendships,
      friend_requests,
      friend_invites,
      event_participants,
      events,
      trip_participants,
      trips,
      verifications,
      accounts,
      sessions,
      users
    RESTART IDENTITY CASCADE
  `);
}

export function extractCookieHeader(response: Response): string {
  const setCookies = response.headers.getSetCookie();
  return setCookies
    .map((entry) => entry.split(";")[0]!)
    .filter((pair) => pair.includes("="))
    .join("; ");
}

export async function signupViaBetterAuth(
  username: string,
  options?: { email?: string; password?: string; ip?: string },
): Promise<{
  response: Response;
  cookie: string;
  user?: { id: string; username?: string; email?: string };
}> {
  const email = options?.email ?? `${username.toLowerCase()}@example.com`;
  const password = options?.password ?? TEST_PASSWORD;

  const response = await betterAuthPost(
    new Request(`${TEST_ORIGIN}/api/auth/sign-up/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: TEST_ORIGIN,
        ...(options?.ip ? { "x-forwarded-for": options.ip } : {}),
      },
      body: JSON.stringify({
        name: username,
        username,
        email,
        password,
      }),
    }),
  );

  const cookie = extractCookieHeader(response);
  let user: { id: string; username?: string; email?: string } | undefined;
  if (response.ok) {
    const body = (await response.clone().json()) as {
      user?: { id: string; username?: string; email?: string };
    };
    user = body.user;
  }

  return { response, cookie, user };
}

export async function createDirectFriendship(
  handle: DbHandle,
  userIdA: string,
  userIdB: string,
): Promise<void> {
  const [userAId, userBId] = canonicalFriendPair(userIdA, userIdB);
  await handle.db
    .insert(friendships)
    .values({ userAId, userBId })
    .onConflictDoNothing();
}
