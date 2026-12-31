import type {
  AuthSessionPort,
  EventRepository,
  TripRepository,
  UserRepository,
} from "@/application/ports";
import { createNextCookieAuthSession } from "@/infrastructure/auth/next-cookie-session";
import { getDb, type AppDatabase } from "@/infrastructure/db/client";
import {
  DrizzleEventRepository,
  DrizzleTripRepository,
  DrizzleUserRepository,
} from "@/infrastructure/repositories";

export interface AppContainer {
  userRepo: UserRepository;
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
    tripRepo: new DrizzleTripRepository(db),
    eventRepo: new DrizzleEventRepository(db),
    authSession,
  };
}

export async function getNextRequestContainer(): Promise<AppContainer> {
  const [db, authSession] = await Promise.all([
    getDb(),
    createNextCookieAuthSession(),
  ]);
  return createAppContainer(db, authSession);
}
