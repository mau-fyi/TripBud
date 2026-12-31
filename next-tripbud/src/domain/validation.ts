import { usernameSchema } from "@/contracts/auth";
import { ValidationError } from "./errors";

export function parseParticipantUsernames(
  input: string | string[] | undefined,
): string[] {
  if (input === undefined) {
    return [];
  }

  const rawList = Array.isArray(input) ? input : input.split(",");
  const seen = new Set<string>();
  const result: string[] = [];

  for (const rawItem of rawList) {
    const trimmed = rawItem.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
}

export function assertValidUsername(username: string): string {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid username.";
    throw new ValidationError(message, { username: [message] });
  }
  return parsed.data;
}

export function partitionValidUsernames(usernames: string[]): {
  valid: string[];
  invalid: Array<{ username: string; reason: string }>;
} {
  const valid: string[] = [];
  const invalid: Array<{ username: string; reason: string }> = [];

  for (const username of usernames) {
    const parsed = usernameSchema.safeParse(username);
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      invalid.push({
        username,
        reason: parsed.error.issues[0]?.message ?? "Invalid username.",
      });
    }
  }

  return { valid, invalid };
}
