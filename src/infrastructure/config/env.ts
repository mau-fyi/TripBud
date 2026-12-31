import { z } from "zod";

const DEV_FALLBACK_SESSION_SECRET =
  "tripbud-local-dev-session-secret-not-for-production-use";

export type DbDriver = "pg" | "pglite";

export interface AppEnv {
  nodeEnv: "development" | "test" | "production";
  dbDriver: DbDriver;
  databaseUrl?: string;
  pgliteDataDir?: string;
  sessionSecret: string;
  sessionCookieSecure: boolean;
}

const rawEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .optional()
    .default("development"),
  DB_DRIVER: z.enum(["pg", "pglite"]).optional(),
  DATABASE_URL: z.string().trim().optional(),
  PGLITE_DATA_DIR: z.string().trim().optional(),
  SESSION_SECRET: z.string().optional(),
  SESSION_COOKIE_SECURE: z.enum(["true", "false"]).optional(),
});

export function parseEnv(
  source: Record<string, string | undefined> = process.env,
): AppEnv {
  const parsed = rawEnvSchema.parse(source);
  const databaseUrl = parsed.DATABASE_URL || undefined;
  const pgliteDataDir = parsed.PGLITE_DATA_DIR || undefined;

  const dbDriver: DbDriver =
    parsed.DB_DRIVER ??
    (databaseUrl && !databaseUrl.startsWith("pglite://") ? "pg" : "pglite");

  if (dbDriver === "pg" && !databaseUrl) {
    throw new Error(
      "DATABASE_URL is required when DB_DRIVER is set to 'pg'.",
    );
  }

  let sessionSecret: string;
  if (parsed.NODE_ENV === "production") {
    if (!parsed.SESSION_SECRET || parsed.SESSION_SECRET.trim().length < 32) {
      throw new Error(
        "SESSION_SECRET must be set to at least 32 characters in production.",
      );
    }
    sessionSecret = parsed.SESSION_SECRET;
  } else {
    if (
      parsed.SESSION_SECRET !== undefined &&
      parsed.SESSION_SECRET.trim().length > 0 &&
      parsed.SESSION_SECRET.trim().length < 32
    ) {
      throw new Error(
        "SESSION_SECRET must be at least 32 characters when provided.",
      );
    }
    sessionSecret =
      parsed.SESSION_SECRET && parsed.SESSION_SECRET.trim().length >= 32
        ? parsed.SESSION_SECRET
        : DEV_FALLBACK_SESSION_SECRET;
  }

  const sessionCookieSecure =
    parsed.SESSION_COOKIE_SECURE !== undefined
      ? parsed.SESSION_COOKIE_SECURE === "true"
      : parsed.NODE_ENV === "production";

  return {
    nodeEnv: parsed.NODE_ENV,
    dbDriver,
    databaseUrl,
    pgliteDataDir,
    sessionSecret,
    sessionCookieSecure,
  };
}
