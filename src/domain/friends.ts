import crypto from "node:crypto";
import { ValidationError } from "./errors";

const INVITE_CODE_BYTES = 16;

export function canonicalFriendPair(
  userIdA: string,
  userIdB: string,
): [string, string] {
  const left = userIdA.trim();
  const right = userIdB.trim();

  if (!left || !right) {
    throw new ValidationError("Both user IDs are required for a friendship.");
  }
  if (left === right) {
    throw new ValidationError("You cannot add yourself as a friend.");
  }

  return left < right ? [left, right] : [right, left];
}

export function generateInviteCode(): string {
  return crypto.randomBytes(INVITE_CODE_BYTES).toString("base64url");
}

export function buildInvitePath(code: string): string {
  return `/invite/${encodeURIComponent(code)}`;
}
