import { sql } from "drizzle-orm";
import { parseEnv } from "@/infrastructure/config/env";
import { createDbHandle, type DbHandle } from "@/infrastructure/db/client";
import {
  CookieAuthSessionAdapter,
  type CookieStoreAdapter,
  type SessionCookieOptions,
} from "@/infrastructure/auth/cookie-session";

export async function createTestDbHandle(): Promise<DbHandle> {
  const handle = createDbHandle(parseEnv());
  await handle.migrate();
  await truncateAllTables(handle);
  return handle;
}

export async function truncateAllTables(handle: DbHandle): Promise<void> {
  await handle.db.execute(sql`
    TRUNCATE TABLE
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

export class MemoryCookieStore implements CookieStoreAdapter {
  public readonly values = new Map<string, string>();
  public readonly lastOptions = new Map<string, SessionCookieOptions>();

  get(name: string): string | undefined {
    return this.values.get(name);
  }

  set(name: string, value: string, options: SessionCookieOptions): void {
    this.values.set(name, value);
    this.lastOptions.set(name, options);
  }

  delete(name: string, options: SessionCookieOptions): void {
    this.values.delete(name);
    this.lastOptions.set(name, options);
  }
}

export function createTestCookieSession(
  store: MemoryCookieStore = new MemoryCookieStore(),
  secret = "test-session-secret-minimum-32-characters-long",
  secure = false,
) {
  return {
    store,
    session: new CookieAuthSessionAdapter(store, {
      sessionSecret: secret,
      sessionCookieSecure: secure,
    }),
  };
}
