import { describe, expect, it } from "vitest";
import { parseEnv } from "@/infrastructure/config/env";

describe("parseEnv", () => {
  it("fails fast in production when SESSION_SECRET is missing", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        DB_DRIVER: "pglite",
      }),
    ).toThrow(/SESSION_SECRET/);
  });

  it("fails fast in production when SESSION_SECRET is shorter than 32 characters", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        DB_DRIVER: "pglite",
        SESSION_SECRET: "too-short-secret",
      }),
    ).toThrow(/SESSION_SECRET/);
  });

  it("succeeds in production with a strong SESSION_SECRET and DATABASE_URL", () => {
    const env = parseEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/tripbud",
      SESSION_SECRET: "a-very-strong-production-secret-32-plus-chars",
    });

    expect(env.nodeEnv).toBe("production");
    expect(env.dbDriver).toBe("pg");
    expect(env.databaseUrl).toBe("postgresql://user:pass@localhost:5432/tripbud");
    expect(env.sessionCookieSecure).toBe(true);
  });

  it("defaults to pglite with dev fallback secret outside production", () => {
    const env = parseEnv({ NODE_ENV: "test" });

    expect(env.dbDriver).toBe("pglite");
    expect(env.sessionSecret.length).toBeGreaterThanOrEqual(32);
    expect(env.sessionCookieSecure).toBe(false);
  });

  it("requires DATABASE_URL when DB_DRIVER is explicitly pg", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "development",
        DB_DRIVER: "pg",
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it("allows overriding SESSION_COOKIE_SECURE explicitly", () => {
    const env = parseEnv({
      NODE_ENV: "production",
      DB_DRIVER: "pglite",
      SESSION_SECRET: "a-very-strong-production-secret-32-plus-chars",
      SESSION_COOKIE_SECURE: "false",
    });

    expect(env.sessionCookieSecure).toBe(false);
  });
});
