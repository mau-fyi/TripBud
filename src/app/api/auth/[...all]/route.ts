import { toNextJsHandler } from "better-auth/next-js";
import { getBetterAuth } from "@/infrastructure/auth/better-auth";

export async function GET(request: Request) {
  const auth = await getBetterAuth();
  return toNextJsHandler(auth).GET(request);
}

export async function POST(request: Request) {
  const auth = await getBetterAuth();
  return toNextJsHandler(auth).POST(request);
}
