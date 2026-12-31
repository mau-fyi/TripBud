import { z } from "zod";

const DEV_FALLBACK_AUTH_SECRET =
  "tripbud-local-dev-session-secret-not-for-production-use";

export type DbDriver = "pg" | "pglite";

export interface AppEnv {
  nodeEnv: "development" | "test" | "production";
  dbDriver: DbDriver;
  databaseUrl?: string;
  pgliteDataDir?: string;
  betterAuthSecret: string;
  betterAuthUrl?: string;
  sessionSecret: string;
  sessionCookieSecure: boolean;
  authRateLimitMax: number;
}

const rawEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .optional()
    .default("development"),
  DB_DRIVER: z.enum(["pg", "pglite"]).optional(),
  DATABASE_URL: z.string().trim().optional(),
  PGLITE_DATA_DIR: z.string().trim().optional(),
  BETTER_AUTH_SECRET: z.string().optional(),
  BETTER_AUTH_URL: z.string().trim().optional(),
  SESSION_SECRET: z.string().optional(),
  SESSION_COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  AUTH_RATE_LIMIT_MAX: z.string().trim().optional(),
});

export function parseEnv(
  source: Record<string, string | undefined> = process.env,
): AppEnv {
  const parsed = rawEnvSchema.parse(source);
  const databaseUrl = parsed.DATABASE_URL || undefined;
  const pgliteDataDir = parsed.PGLITE_DATA_DIR || undefined;
  const betterAuthUrl = parsed.BETTER_AUTH_URL || undefined;

  if (betterAuthUrl) {
    const validUrl = z.string().url().safeParse(betterAuthUrl);
    if (!validUrl.success) {
      throw new Error("BETTER_AUTH_URL must be a valid URL when provided.");
    }
  }

  const dbDriver: DbDriver =
    parsed.DB_DRIVER ??
    (databaseUrl && !databaseUrl.startsWith("pglite://") ? "pg" : "pglite");

  if (dbDriver === "pg" && !databaseUrl) {
    throw new Error(
      "DATABASE_URL is required when DB_DRIVER is set to 'pg'.",
    );
  }

  const rawSecret = parsed.BETTER_AUTH_SECRET ?? parsed.SESSION_SECRET;
  let betterAuthSecret: string;
  if (parsed.NODE_ENV === "production") {
    if (!rawSecret || rawSecret.trim().length < 32) {
      throw new Error(
        "BETTER_AUTH_SECRET (or SESSION_SECRET) must be set to at least 32 characters in production.",
      );
    }
    betterAuthSecret = rawSecret;
  } else {
    if (
      rawSecret !== undefined &&
      rawSecret.trim().length > 0 &&
      rawSecret.trim().length < 32
    ) {
      throw new Error(
        "BETTER_AUTH_SECRET (or SESSION_SECRET) must be at least 32 characters when provided.",
      );
    }
    betterAuthSecret =
      rawSecret && rawSecret.trim().length >= 32
        ? rawSecret
        : DEV_FALLBACK_AUTH_SECRET;
  }

  const sessionCookieSecure =
    parsed.SESSION_COOKIE_SECURE !== undefined
      ? parsed.SESSION_COOKIE_SECURE === "true"
      : parsed.NODE_ENV === "production";

  let authRateLimitMax = 10;
  if (parsed.AUTH_RATE_LIMIT_MAX) {
    const num = Number(parsed.AUTH_RATE_LIMIT_MAX);
    if (!Number.isInteger(num) || num < 1) {
      throw new Error("AUTH_RATE_LIMIT_MAX must be a positive integer.");
    }
    authRateLimitMax = num;
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    dbDriver,
    databaseUrl,
    pgliteDataDir,
    betterAuthSecret,
    betterAuthUrl,
    sessionSecret: betterAuthSecret,
    sessionCookieSecure,
    authRateLimitMax,
  };
}
