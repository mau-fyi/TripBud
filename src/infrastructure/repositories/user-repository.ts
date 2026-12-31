import { eq, inArray } from "drizzle-orm";
import type { UserRecord, UserRepository } from "@/application/ports";
import { ConflictError } from "@/domain/errors";
import type { AppDatabase } from "@/infrastructure/db/client";
import { users } from "@/infrastructure/db/schema";
import { isUuid } from "./utils";

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as { code?: string; cause?: { code?: string } };
  return err.code === "23505" || err.cause?.code === "23505";
}

function toUserRecord(row: {
  id: string;
  username: string;
  displayUsername: string | null;
}): UserRecord {
  return {
    id: row.id,
    username: row.displayUsername ?? row.username,
  };
}

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: AppDatabase) {}

  async findById(id: string): Promise<UserRecord | null> {
    if (!isUuid(id)) {
      return null;
    }
    const [row] = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ? toUserRecord(row) : null;
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    const normalized = username.trim().toLowerCase();
    const [row] = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(users)
      .where(eq(users.username, normalized))
      .limit(1);
    return row ? toUserRecord(row) : null;
  }

  async findManyByUsernames(usernames: string[]): Promise<UserRecord[]> {
    if (usernames.length === 0) {
      return [];
    }
    const normalized = Array.from(
      new Set(usernames.map((u) => u.trim().toLowerCase())),
    );
    const rows = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayUsername: users.displayUsername,
      })
      .from(users)
      .where(inArray(users.username, normalized));
    return rows.map(toUserRecord);
  }

  async create(username: string): Promise<UserRecord> {
    const trimmed = username.trim();
    const normalized = trimmed.toLowerCase();
    try {
      const [created] = await this.db
        .insert(users)
        .values({
          name: trimmed,
          email: `${normalized}@local.tripbud.invalid`,
          username: normalized,
          displayUsername: trimmed,
        })
        .returning({
          id: users.id,
          username: users.username,
          displayUsername: users.displayUsername,
        });
      if (!created) {
        throw new Error("Failed to create user record.");
      }
      return toUserRecord(created);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError("Username is already taken.");
      }
      throw error;
    }
  }
}
