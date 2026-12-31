import { cookies } from "next/headers";
import type { AuthSessionPort } from "@/application/ports";
import { parseEnv } from "@/infrastructure/config/env";
import {
  CookieAuthSessionAdapter,
  type CookieStoreAdapter,
} from "./cookie-session";

export async function createNextCookieAuthSession(): Promise<AuthSessionPort> {
  const store = await cookies();
  const adapter: CookieStoreAdapter = {
    get(name) {
      return store.get(name)?.value;
    },
    set(name, value, options) {
      store.set(name, value, options);
    },
    delete(name, options) {
      store.set(name, "", options);
    },
  };
  return new CookieAuthSessionAdapter(adapter, parseEnv());
}
