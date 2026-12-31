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

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: AppDatabase) {}

  async findById(id: string): Promise<UserRecord | null> {
    if (!isUuid(id)) {
      return null;
    }
    const [row] = await this.db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ?? null;
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    const [row] = await this.db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    return row ?? null;
  }

  async findManyByUsernames(usernames: string[]): Promise<UserRecord[]> {
    if (usernames.length === 0) {
      return [];
    }
    return this.db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(inArray(users.username, usernames));
  }

  async create(username: string): Promise<UserRecord> {
    try {
      const [created] = await this.db
        .insert(users)
        .values({ username })
        .returning({ id: users.id, username: users.username });
      if (!created) {
        throw new Error("Failed to create user record.");
      }
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError("Username is already taken.");
      }
      throw error;
    }
  }
}
