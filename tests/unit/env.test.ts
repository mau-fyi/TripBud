import { describe, expect, it } from "vitest";
import { parseEnv } from "@/infrastructure/config/env";

describe("parseEnv", () => {
  it("fails fast in production when BETTER_AUTH_SECRET and SESSION_SECRET are missing", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        DB_DRIVER: "pglite",
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("fails fast in production when secret is shorter than 32 characters", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        DB_DRIVER: "pglite",
        BETTER_AUTH_SECRET: "too-short-secret",
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("accepts BETTER_AUTH_SECRET and BETTER_AUTH_URL in production", () => {
    const env = parseEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/tripbud",
      BETTER_AUTH_SECRET: "a-very-strong-production-secret-32-plus-chars",
      BETTER_AUTH_URL: "https://tripbud.example.com",
    });

    expect(env.nodeEnv).toBe("production");
    expect(env.dbDriver).toBe("pg");
    expect(env.databaseUrl).toBe("postgresql://user:pass@localhost:5432/tripbud");
    expect(env.betterAuthSecret).toBe(
      "a-very-strong-production-secret-32-plus-chars",
    );
    expect(env.betterAuthUrl).toBe("https://tripbud.example.com");
    expect(env.sessionCookieSecure).toBe(true);
    expect(env.authRateLimitMax).toBe(10);
  });

  it("falls back to legacy SESSION_SECRET when BETTER_AUTH_SECRET is unset", () => {
    const env = parseEnv({
      NODE_ENV: "production",
      DB_DRIVER: "pglite",
      SESSION_SECRET: "legacy-strong-production-secret-32-plus-chars",
    });

    expect(env.betterAuthSecret).toBe(
      "legacy-strong-production-secret-32-plus-chars",
    );
  });

  it("defaults to pglite with dev fallback secret outside production", () => {
    const env = parseEnv({ NODE_ENV: "test" });

    expect(env.dbDriver).toBe("pglite");
    expect(env.betterAuthSecret.length).toBeGreaterThanOrEqual(32);
    expect(env.sessionCookieSecure).toBe(false);
    expect(env.authRateLimitMax).toBe(10);
  });

  it("validates BETTER_AUTH_URL, AUTH_RATE_LIMIT_MAX, and DATABASE_URL", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "development",
        DB_DRIVER: "pg",
      }),
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      parseEnv({
        NODE_ENV: "development",
        BETTER_AUTH_URL: "not-a-url",
      }),
    ).toThrow(/BETTER_AUTH_URL/);

    expect(() =>
      parseEnv({
        NODE_ENV: "development",
        AUTH_RATE_LIMIT_MAX: "0",
      }),
    ).toThrow(/AUTH_RATE_LIMIT_MAX/);

    const custom = parseEnv({
      NODE_ENV: "test",
      AUTH_RATE_LIMIT_MAX: "25",
      SESSION_COOKIE_SECURE: "true",
    });
    expect(custom.authRateLimitMax).toBe(25);
    expect(custom.sessionCookieSecure).toBe(true);
  });
});
