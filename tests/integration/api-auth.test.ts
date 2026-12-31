import { eq } from "drizzle-orm";
import { toNextJsHandler } from "better-auth/next-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  GET as betterAuthGet,
  POST as betterAuthPost,
} from "@/app/api/auth/[...all]/route";
import { GET as tripsGet } from "@/app/api/trips/route";
import { createBetterAuth } from "@/infrastructure/auth/better-auth";
import { parseEnv } from "@/infrastructure/config/env";
import {
  resetGlobalDbForTests,
  setGlobalDbHandleForTests,
  type DbHandle,
} from "@/infrastructure/db/client";
import { accounts, sessions } from "@/infrastructure/db/schema";
import {
  createTestDbHandle,
  extractCookieHeader,
  signupViaBetterAuth,
  TEST_ORIGIN,
  TEST_PASSWORD,
  truncateAllTables,
} from "./helpers";

describe("Better Auth API routes integration", () => {
  let handle: DbHandle;

  beforeAll(async () => {
    handle = await createTestDbHandle();
    setGlobalDbHandleForTests(handle);
  });

  beforeEach(async () => {
    await truncateAllTables(handle);
  });

  afterAll(async () => {
    await resetGlobalDbForTests();
  });

  it("handles signup with hashed password, HttpOnly+SameSite=Lax cookie, weak password, invalid username, and duplicates", async () => {
    // Weak password rejected (<12 chars)
    const weakRes = await signupViaBetterAuth("alice", {
      password: "short123456",
      ip: "10.0.1.1",
    });
    expect(weakRes.response.status).toBe(400);
    expect(weakRes.cookie).toBe("");

    // Invalid username rejected
    const badUsername = await signupViaBetterAuth("bad user!", {
      ip: "10.0.1.2",
    });
    expect(badUsername.response.status).toBe(400);
    expect(badUsername.cookie).toBe("");

    // Valid signup succeeds
    const valid = await signupViaBetterAuth("Alice_01", {
      email: "alice@example.com",
      password: TEST_PASSWORD,
      ip: "10.0.1.3",
    });
    expect(valid.response.status).toBe(200);
    const setCookieHeader = valid.response.headers.getSetCookie().join("; ");
    expect(setCookieHeader).toMatch(/HttpOnly/i);
    expect(setCookieHeader).toMatch(/SameSite=Lax/i);
    expect(valid.user?.id).toBeTruthy();

    // Password must be stored hashed, never plaintext
    const [accountRow] = await handle.db
      .select({ password: accounts.password })
      .from(accounts)
      .where(eq(accounts.userId, valid.user!.id));
    expect(accountRow?.password).toBeTruthy();
    expect(accountRow?.password).not.toBe(TEST_PASSWORD);
    expect(accountRow?.password).not.toContain(TEST_PASSWORD);

    // Session works against protected TripBud API
    const tripsRes = await tripsGet(
      new Request(`${TEST_ORIGIN}/api/trips`, {
        headers: { cookie: valid.cookie },
      }),
    );
    expect(tripsRes.status).toBe(200);
    expect(await tripsRes.json()).toEqual([]);

    // Duplicate username rejected without cookie
    const dupUser = await signupViaBetterAuth("alice_01", {
      email: "different@example.com",
      ip: "10.0.1.4",
    });
    expect([400, 422]).toContain(dupUser.response.status);
    expect(dupUser.cookie).toBe("");

    // Duplicate email rejected without cookie
    const dupEmail = await signupViaBetterAuth("alice_other", {
      email: "alice@example.com",
      ip: "10.0.1.5",
    });
    expect([400, 422]).toContain(dupEmail.response.status);
    expect(dupEmail.cookie).toBe("");
  });

  it("supports username and email sign-in, generic 401 errors, expired session rejection, and revocable logout", async () => {
    const created = await signupViaBetterAuth("Bob_Travel", {
      email: "bob@example.com",
      password: TEST_PASSWORD,
      ip: "10.0.2.1",
    });
    expect(created.response.status).toBe(200);

    // Sign in by username
    const usernameLoginRes = await betterAuthPost(
      new Request(`${TEST_ORIGIN}/api/auth/sign-in/username`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: TEST_ORIGIN,
          "x-forwarded-for": "10.0.2.2",
        },
        body: JSON.stringify({
          username: "bob_travel",
          password: TEST_PASSWORD,
        }),
      }),
    );
    expect(usernameLoginRes.status).toBe(200);
    const usernameCookie = extractCookieHeader(usernameLoginRes);
    expect(usernameCookie).toBeTruthy();

    // Sign in by email
    const emailLoginRes = await betterAuthPost(
      new Request(`${TEST_ORIGIN}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: TEST_ORIGIN,
          "x-forwarded-for": "10.0.2.3",
        },
        body: JSON.stringify({
          email: "bob@example.com",
          password: TEST_PASSWORD,
        }),
      }),
    );
    expect(emailLoginRes.status).toBe(200);
    const emailCookie = extractCookieHeader(emailLoginRes);
    expect(emailCookie).toBeTruthy();

    // Wrong password & unknown account both fail with 401 and no cookie
    const wrongPassRes = await betterAuthPost(
      new Request(`${TEST_ORIGIN}/api/auth/sign-in/username`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: TEST_ORIGIN,
          "x-forwarded-for": "10.0.2.4",
        },
        body: JSON.stringify({
          username: "bob_travel",
          password: "WrongPassword999!",
        }),
      }),
    );
    expect(wrongPassRes.status).toBe(401);
    expect(extractCookieHeader(wrongPassRes)).toBe("");

    const unknownUserRes = await betterAuthPost(
      new Request(`${TEST_ORIGIN}/api/auth/sign-in/username`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: TEST_ORIGIN,
          "x-forwarded-for": "10.0.2.5",
        },
        body: JSON.stringify({
          username: "nonexistent_user",
          password: TEST_PASSWORD,
        }),
      }),
    );
    expect(unknownUserRes.status).toBe(401);
    expect(extractCookieHeader(unknownUserRes)).toBe("");

    // Tampered cookie rejected on protected endpoint
    const tamperedRes = await tripsGet(
      new Request(`${TEST_ORIGIN}/api/trips`, {
        headers: { cookie: `${usernameCookie}tampered` },
      }),
    );
    expect(tamperedRes.status).toBe(401);

    // Sign out revokes DB session immediately so replaying old cookie is rejected with 401
    const signOutRes = await betterAuthPost(
      new Request(`${TEST_ORIGIN}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          cookie: usernameCookie,
          origin: TEST_ORIGIN,
        },
      }),
    );
    expect(signOutRes.status).toBe(200);

    const replayAfterSignOut = await tripsGet(
      new Request(`${TEST_ORIGIN}/api/trips`, {
        headers: { cookie: usernameCookie },
      }),
    );
    expect(replayAfterSignOut.status).toBe(401);

    // Active session check via /api/auth/get-session works for non-revoked emailCookie
    const getSessionRes = await betterAuthGet(
      new Request(`${TEST_ORIGIN}/api/auth/get-session`, {
        headers: { cookie: emailCookie },
      }),
    );
    expect(getSessionRes.status).toBe(200);
    const sessionBody = (await getSessionRes.json()) as {
      user?: { id: string };
    };
    expect(sessionBody.user?.id).toBe(created.user?.id);

    // Expiring session in DB causes immediate 401 rejection
    await handle.db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(sessions.userId, created.user!.id));

    const expiredRes = await tripsGet(
      new Request(`${TEST_ORIGIN}/api/trips`, {
        headers: { cookie: emailCookie },
      }),
    );
    expect(expiredRes.status).toBe(401);
  });

  it("rate-limits excessive sign-in attempts with HTTP 429", async () => {
    const strictAuth = createBetterAuth(
      handle.db,
      parseEnv({
        NODE_ENV: "test",
        DB_DRIVER: "pglite",
        AUTH_RATE_LIMIT_MAX: "3",
      }),
    );
    const handler = toNextJsHandler(strictAuth);

    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await handler.POST(
        new Request(`${TEST_ORIGIN}/api/auth/sign-in/username`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: TEST_ORIGIN,
            "x-forwarded-for": "198.51.100.42",
          },
          body: JSON.stringify({
            username: "missing",
            password: "WrongPassword123!",
          }),
        }),
      );
      statuses.push(res.status);
    }

    expect(statuses.slice(0, 3)).toEqual([401, 401, 401]);
    expect(statuses[3]).toBe(429);
  });
});
