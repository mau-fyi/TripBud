"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatusMessage } from "@/app/_components/StatusMessage";
import {
  PENDING_INVITE_COOKIE_NAME,
  PENDING_INVITE_MAX_AGE_SECONDS,
  type FriendInvitePreviewDto,
} from "@/contracts/friends";

export function setPendingInviteCookieClient(code: string): void {
  if (typeof document === "undefined") {
    return;
  }
  const encoded = encodeURIComponent(code);
  document.cookie = `${PENDING_INVITE_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${PENDING_INVITE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function clearPendingInviteCookieClient(): void {
  if (typeof document === "undefined") {
    return;
  }
  document.cookie = `${PENDING_INVITE_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}

interface FriendInviteModalProps {
  preview: FriendInvitePreviewDto;
  redirectAfterAction?: string;
  onClose?: () => void;
}

export function FriendInviteModal({
  preview,
  redirectAfterAction,
  onClose,
}: FriendInviteModalProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function clearPendingOnServer() {
    clearPendingInviteCookieClient();
    await fetch("/api/friends/pending-invite", { method: "DELETE" }).catch(
      () => undefined,
    );
  }

  async function handleSendRequest() {
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/friends/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: preview.code }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not send friend request.");
        return;
      }

      clearPendingInviteCookieClient();
      setSent(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDismiss() {
    setSubmitting(true);
    await clearPendingOnServer();
    setSubmitting(false);
    if (onClose) {
      onClose();
      router.refresh();
    } else if (redirectAfterAction) {
      router.push(redirectAfterAction);
      router.refresh();
    }
  }

  function handleDone() {
    if (onClose) {
      onClose();
      router.refresh();
    } else if (redirectAfterAction) {
      router.push(redirectAfterAction);
      router.refresh();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="friend-invite-modal-title"
      data-testid="friend-invite-modal"
    >
      <div className="w-full max-w-md rounded-[20px] border-4 border-[var(--third-color)] bg-white p-6 shadow-xl">
        <h2
          id="friend-invite-modal-title"
          className="text-center text-2xl font-semibold text-[var(--third-color)]"
        >
          Friend Request
        </h2>

        {error ? (
          <div className="mt-4 text-center">
            <StatusMessage kind="error" message={error} />
          </div>
        ) : null}

        {sent ? (
          <div className="mt-4 flex flex-col items-center gap-4 text-center">
            <StatusMessage
              kind="success"
              message={`Friend request sent to ${preview.inviterUsername}! They'll need to approve it before you're friends.`}
            />
            <button
              type="button"
              onClick={handleDone}
              data-testid="friend-invite-done-btn"
              className="tb-btn-primary px-6 py-2.5 text-sm font-medium"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <p className="mt-4 text-center text-base text-[var(--second-color)]">
              Send a friend request to{" "}
              <span className="font-semibold text-[#111827]">
                {preview.inviterUsername}
              </span>
              ?
            </p>
            <p className="mt-2 text-center text-sm text-[var(--second-color)]">
              They will need to approve your request before you become friends.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleSendRequest}
                disabled={submitting}
                data-testid="send-friend-request-btn"
                className="tb-btn-primary px-5 py-2.5 text-sm font-medium"
              >
                {submitting ? "Sending..." : "Send Friend Request"}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                disabled={submitting}
                data-testid="dismiss-friend-invite-btn"
                className="cursor-pointer rounded-[10px] border-2 border-[var(--third-color)] bg-white px-5 py-2.5 text-sm font-medium text-[var(--second-color)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Dismiss
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
