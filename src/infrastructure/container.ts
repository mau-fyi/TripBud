import type {
  AuthSessionPort,
  EventRepository,
  FriendRepository,
  TripRepository,
  UserRepository,
} from "@/application/ports";
import { createNextBetterAuthSession } from "@/infrastructure/auth/better-auth-session";
import { getDb, type AppDatabase } from "@/infrastructure/db/client";
import {
  DrizzleEventRepository,
  DrizzleFriendRepository,
  DrizzleTripRepository,
  DrizzleUserRepository,
} from "@/infrastructure/repositories";

export interface AppContainer {
  userRepo: UserRepository;
  friendRepo: FriendRepository;
  tripRepo: TripRepository;
  eventRepo: EventRepository;
  authSession: AuthSessionPort;
}

export function createAppContainer(
  db: AppDatabase,
  authSession: AuthSessionPort,
): AppContainer {
  return {
    userRepo: new DrizzleUserRepository(db),
    friendRepo: new DrizzleFriendRepository(db),
    tripRepo: new DrizzleTripRepository(db),
    eventRepo: new DrizzleEventRepository(db),
    authSession,
  };
}

export async function getNextRequestContainer(): Promise<AppContainer> {
  const db = await getDb();
  const authSession = await createNextBetterAuthSession(db);
  return createAppContainer(db, authSession);
}
