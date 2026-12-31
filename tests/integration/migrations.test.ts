import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { parseEnv } from "@/infrastructure/config/env";
import { createDbHandle } from "@/infrastructure/db/client";

describe("database migrations", () => {
  it("applies all Drizzle SQL migrations cleanly on a fresh database", async () => {
    const handle = createDbHandle(parseEnv());
    try {
      await handle.migrate();
      // Running migrate a second time must be idempotent
      await handle.migrate();

      const result = await handle.db.execute(sql`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        ORDER BY table_name
      `);

      const tableNames = (
        result.rows as Array<{ table_name: string }>
      ).map((r) => r.table_name);

      expect(tableNames).toEqual(
        expect.arrayContaining([
          "users",
          "sessions",
          "accounts",
          "verifications",
          "trips",
          "trip_participants",
          "events",
          "event_participants",
          "friend_invites",
          "friend_requests",
          "friendships",
        ]),
      );
    } finally {
      await handle.close();
    }
  });
});
