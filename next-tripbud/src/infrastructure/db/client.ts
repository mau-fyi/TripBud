import path from "path";
import { PGlite } from "@electric-sql/pglite";
import {
  drizzle as drizzleNodePg,
  type NodePgDatabase,
} from "drizzle-orm/node-postgres";
import { migrate as migrateNodePg } from "drizzle-orm/node-postgres/migrator";
import {
  drizzle as drizzlePglite,
  type PgliteDatabase,
} from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { Pool } from "pg";
import { parseEnv, type AppEnv } from "@/infrastructure/config/env";
import * as schema from "./schema";

export type AppDatabase = NodePgDatabase<typeof schema>;

export interface DbHandle {
  driver: "pg" | "pglite";
  db: AppDatabase;
  migrate: () => Promise<void>;
  close: () => Promise<void>;
}

export function getMigrationsFolder(): string {
  return path.resolve(process.cwd(), "drizzle");
}

export function createDbHandle(env: AppEnv = parseEnv()): DbHandle {
  const migrationsFolder = getMigrationsFolder();

  if (env.dbDriver === "pg") {
    const pool = new Pool({ connectionString: env.databaseUrl });
    const db = drizzleNodePg(pool, { schema });
    return {
      driver: "pg",
      db,
      migrate: async () => {
        await migrateNodePg(db, { migrationsFolder });
      },
      close: async () => {
        await pool.end();
      },
    };
  }

  const pglite = env.pgliteDataDir
    ? new PGlite(env.pgliteDataDir)
    : new PGlite();
  const pgliteDb: PgliteDatabase<typeof schema> = drizzlePglite(pglite, {
    schema,
  });

  return {
    driver: "pglite",
    db: pgliteDb as unknown as AppDatabase,
    migrate: async () => {
      await migratePglite(pgliteDb, { migrationsFolder });
    },
    close: async () => {
      await pglite.close();
    },
  };
}

const globalForDb = globalThis as unknown as {
  __tripbudDbHandle?: DbHandle;
  __tripbudReadyPromise?: Promise<DbHandle>;
};

export async function getDbHandle(): Promise<DbHandle> {
  if (!globalForDb.__tripbudReadyPromise) {
    globalForDb.__tripbudReadyPromise = (async () => {
      const handle = createDbHandle();
      if (handle.driver === "pglite") {
        await handle.migrate();
      }
      globalForDb.__tripbudDbHandle = handle;
      return handle;
    })();
  }
  return globalForDb.__tripbudReadyPromise;
}

export async function getDb(): Promise<AppDatabase> {
  const handle = await getDbHandle();
  return handle.db;
}

export async function resetGlobalDbForTests(): Promise<void> {
  if (globalForDb.__tripbudDbHandle) {
    await globalForDb.__tripbudDbHandle.close();
  }
  globalForDb.__tripbudDbHandle = undefined;
  globalForDb.__tripbudReadyPromise = undefined;
}

export function setGlobalDbHandleForTests(handle: DbHandle): void {
  globalForDb.__tripbudDbHandle = handle;
  globalForDb.__tripbudReadyPromise = Promise.resolve(handle);
}
