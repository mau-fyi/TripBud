import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { username } from "better-auth/plugins";
import { USERNAME_REGEX } from "@/contracts/auth";
import { parseEnv, type AppEnv } from "@/infrastructure/config/env";
import { getDb, type AppDatabase } from "@/infrastructure/db/client";
import {
  accounts,
  sessions,
  users,
  verifications,
} from "@/infrastructure/db/schema";

const DEV_TRUSTED_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3100",
  "http://127.0.0.1:3100",
];

export function createBetterAuth(db: AppDatabase, env: AppEnv = parseEnv()) {
  const trustedOrigins = new Set<string>();
  if (env.betterAuthUrl) {
    trustedOrigins.add(env.betterAuthUrl);
  }
  if (env.nodeEnv !== "production" || !env.sessionCookieSecure) {
    for (const origin of DEV_TRUSTED_ORIGINS) {
      trustedOrigins.add(origin);
    }
  }

  return betterAuth({
    secret: env.betterAuthSecret,
    ...(env.betterAuthUrl ? { baseURL: env.betterAuthUrl } : {}),
    trustedOrigins: Array.from(trustedOrigins),
    database: drizzleAdapter(db, {
      provider: "pg",
      usePlural: true,
      schema: {
        users,
        sessions,
        accounts,
        verifications,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: Math.max(100, env.authRateLimitMax * 10),
      customRules: {
        "/sign-in/*": {
          window: 60,
          max: env.authRateLimitMax,
        },
        "/sign-up/*": {
          window: 60,
          max: env.authRateLimitMax,
        },
      },
    },
    advanced: {
      database: {
        generateId: "uuid",
      },
      useSecureCookies: env.sessionCookieSecure,
    },
    plugins: [
      username({
        minUsernameLength: 1,
        maxUsernameLength: 64,
        usernameValidator: (value) => USERNAME_REGEX.test(value),
      }),
    ],
  });
}

export type BetterAuthInstance = ReturnType<typeof createBetterAuth>;

const authByDb = new WeakMap<AppDatabase, BetterAuthInstance>();

export function getBetterAuthForDb(
  db: AppDatabase,
  env?: AppEnv,
): BetterAuthInstance {
  if (env) {
    return createBetterAuth(db, env);
  }
  let instance = authByDb.get(db);
  if (!instance) {
    instance = createBetterAuth(db, parseEnv());
    authByDb.set(db, instance);
  }
  return instance;
}

export async function getBetterAuth(): Promise<BetterAuthInstance> {
  const db = await getDb();
  return getBetterAuthForDb(db);
}
