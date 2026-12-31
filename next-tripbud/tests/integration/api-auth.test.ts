import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { POST as signupPost } from "@/app/api/auth/signup/route";
import { SESSION_COOKIE_NAME } from "@/infrastructure/auth/cookie-session";
import {
  resetGlobalDbForTests,
  setGlobalDbHandleForTests,
  type DbHandle,
} from "@/infrastructure/db/client";
import { createTestDbHandle, truncateAllTables } from "./helpers";

function extractCookiePair(response: Response): string {
  const setCookies = response.headers.getSetCookie();
  const match = setCookies.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  expect(match).toBeDefined();
  return match!.split(";")[0]!;
}

describe("auth API routes integration", () => {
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

  it("handles signup (201), Set-Cookie HttpOnly+SameSite=Lax, /me (200), duplicate (409), and invalid (400)", async () => {
    const invalidRes = await signupPost(
      new Request("http://localhost/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "bad user!" }),
      }),
    );
    expect(invalidRes.status).toBe(400);

    const signupRes = await signupPost(
      new Request("http://localhost/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "alice" }),
      }),
    );
    expect(signupRes.status).toBe(201);
    const setCookieHeader = signupRes.headers.getSetCookie().join("; ");
    expect(setCookieHeader).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookieHeader).toMatch(/HttpOnly/i);
    expect(setCookieHeader).toMatch(/SameSite=lax/i);

    const signupJson = await signupRes.json();
    expect(signupJson.user.username).toBe("alice");

    const cookie = extractCookiePair(signupRes);
    const meRes = await meGet(
      new Request("http://localhost/api/auth/me", {
        headers: { cookie },
      }),
    );
    expect(meRes.status).toBe(200);
    expect(await meRes.json()).toEqual(signupJson);

    const duplicateRes = await signupPost(
      new Request("http://localhost/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "alice" }),
      }),
    );
    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.headers.getSetCookie()).toEqual([]);
  });

  it("handles login (200/404), tampered/missing cookies (401), and logout cookie clearing", async () => {
    const notFoundRes = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "nobody" }),
      }),
    );
    expect(notFoundRes.status).toBe(404);

    await signupPost(
      new Request("http://localhost/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "bob" }),
      }),
    );

    const loginRes = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "bob" }),
      }),
    );
    expect(loginRes.status).toBe(200);
    const cookie = extractCookiePair(loginRes);

    const unauthRes = await meGet(new Request("http://localhost/api/auth/me"));
    expect(unauthRes.status).toBe(401);

    const tamperedRes = await meGet(
      new Request("http://localhost/api/auth/me", {
        headers: { cookie: `${cookie}tampered` },
      }),
    );
    expect(tamperedRes.status).toBe(401);

    const logoutRes = await logoutPost(
      new Request("http://localhost/api/auth/logout", {
        method: "POST",
        headers: { cookie },
      }),
    );
    expect(logoutRes.status).toBe(200);
    const clearedHeader = logoutRes.headers.getSetCookie().join("; ");
    expect(clearedHeader).toMatch(/Max-Age=0/i);

    const clearedPair = extractCookiePair(logoutRes);
    const afterLogoutRes = await meGet(
      new Request("http://localhost/api/auth/me", {
        headers: { cookie: clearedPair },
      }),
    );
    expect(afterLogoutRes.status).toBe(401);
  });
});
