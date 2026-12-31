"use client";

import { useEffect, useState } from "react";
import { StatusMessage } from "@/app/_components/StatusMessage";
import type {
  FriendDto,
  FriendInviteLinkDto,
  FriendRequestDto,
  FriendRequestsListDto,
} from "@/contracts/friends";

interface FriendsClientProps {
  initialInviteLink: FriendInviteLinkDto;
  initialFriends: FriendDto[];
  initialRequests: FriendRequestsListDto;
}

export function FriendsClient({
  initialInviteLink,
  initialFriends,
  initialRequests,
}: FriendsClientProps) {
  const [inviteLink, setInviteLink] = useState(initialInviteLink);
  const [origin, setOrigin] = useState("");
  const [friends, setFriends] = useState(initialFriends);
  const [incoming, setIncoming] = useState<FriendRequestDto[]>(
    initialRequests.incoming,
  );
  const [outgoing] = useState<FriendRequestDto[]>(initialRequests.outgoing);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const shareUrl = origin ? `${origin}${inviteLink.invitePath}` : inviteLink.invitePath;

  async function handleCopy() {
    setError(null);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setNotice("Invite link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice("Copy failed — you can select and copy the link directly.");
    }
  }

  async function handleRegenerate() {
    setError(null);
    setNotice(null);
    setRegenerating(true);
    try {
      const response = await fetch("/api/friends/invite-link/regenerate", {
        method: "POST",
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not regenerate invite link.");
        return;
      }
      const next = (await response.json()) as FriendInviteLinkDto;
      setInviteLink(next);
      setNotice("Invite link regenerated. Your previous link is now invalid.");
    } catch {
      setError("Network error while regenerating invite link.");
    } finally {
      setRegenerating(false);
    }
  }

  async function handleApprove(requestId: string) {
    setError(null);
    setNotice(null);
    setBusyId(requestId);
    try {
      const response = await fetch(
        `/api/friends/requests/${requestId}/approve`,
        { method: "POST" },
      );
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not approve request.");
        return;
      }
      const data = (await response.json()) as {
        friend: FriendDto;
      };
      setIncoming((prev) => prev.filter((item) => item.id !== requestId));
      setFriends((prev) =>
        [...prev.filter((f) => f.id !== data.friend.id), data.friend].sort(
          (a, b) => a.username.toLowerCase().localeCompare(b.username.toLowerCase()),
        ),
      );
      setNotice(`You are now friends with ${data.friend.username}!`);
    } catch {
      setError("Network error while approving request.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecline(requestId: string) {
    setError(null);
    setNotice(null);
    setBusyId(requestId);
    try {
      const response = await fetch(
        `/api/friends/requests/${requestId}/decline`,
        { method: "POST" },
      );
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not decline request.");
        return;
      }
      setIncoming((prev) => prev.filter((item) => item.id !== requestId));
      setNotice("Friend request declined.");
    } catch {
      setError("Network error while declining request.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveFriend(friend: FriendDto) {
    setError(null);
    setNotice(null);
    setBusyId(friend.id);
    try {
      const response = await fetch(`/api/friends/${friend.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not remove friend.");
        return;
      }
      setFriends((prev) => prev.filter((item) => item.id !== friend.id));
      setNotice(`Removed ${friend.username} from your friends.`);
    } catch {
      setError("Network error while removing friend.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      <div className="min-h-6 text-center">
        {error ? <StatusMessage kind="error" message={error} /> : null}
        {notice ? <StatusMessage kind="success" message={notice} /> : null}
      </div>

      <section
        aria-label="Your Invite Link"
        data-testid="invite-link-section"
        className="rounded-[20px] border-4 border-[var(--third-color)] p-6"
      >
        <h2 className="border-b-2 border-[var(--third-color)] pb-1 text-2xl font-medium">
          Your Invite Link
        </h2>
        <p className="mt-3 text-sm text-[var(--second-color)]">
          Share this link with people you want to add. They will still need your
          approval before becoming your friend.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            readOnly
            aria-label="Personal friend invite link"
            data-testid="invite-link-input"
            value={shareUrl}
            className="tb-input min-w-[240px] flex-1 py-1.5 text-sm font-mono"
          />
          <button
            type="button"
            onClick={handleCopy}
            data-testid="copy-invite-link-btn"
            className="tb-btn-primary px-4 py-2 text-sm font-medium"
          >
            {copied ? "Copied!" : "Copy Link"}
          </button>
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenerating}
            data-testid="regenerate-invite-link-btn"
            className="cursor-pointer rounded-[10px] border-2 border-[var(--third-color)] bg-white px-4 py-2 text-sm font-medium text-[var(--second-color)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {regenerating ? "Regenerating..." : "Regenerate Link"}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <section
          aria-label="Incoming Friend Requests"
          data-testid="incoming-requests-section"
          className="rounded-[20px] border-4 border-[var(--third-color)] p-6"
        >
          <h2 className="border-b-2 border-[var(--third-color)] pb-1 text-2xl font-medium">
            Incoming Requests
          </h2>

          {incoming.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--second-color)]">
              No pending incoming requests.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {incoming.map((req) => (
                <li
                  key={req.id}
                  data-testid={`incoming-request-${req.requesterUsername}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border-2 border-[var(--third-color)] p-3"
                >
                  <span className="font-medium text-[#111827]">
                    {req.requesterUsername}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleApprove(req.id)}
                      disabled={busyId === req.id}
                      data-testid="approve-request-btn"
                      className="tb-btn-primary px-3 py-1.5 text-sm font-medium"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecline(req.id)}
                      disabled={busyId === req.id}
                      data-testid="decline-request-btn"
                      className="cursor-pointer rounded-[10px] border-2 border-[var(--second-color)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--second-color)] disabled:opacity-60"
                    >
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-6 border-b border-[var(--third-color)] pb-1 text-lg font-medium text-[var(--second-color)]">
            Outgoing Requests
          </h3>
          <div data-testid="outgoing-requests-section" className="mt-3">
            {outgoing.length === 0 ? (
              <p className="text-sm text-[var(--second-color)]">
                No pending outgoing requests.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {outgoing.map((req) => (
                  <li
                    key={req.id}
                    data-testid={`outgoing-request-${req.recipientUsername}`}
                    className="flex items-center justify-between rounded-[10px] border border-[var(--third-color)] px-3 py-2 text-sm"
                  >
                    <span className="font-medium">{req.recipientUsername}</span>
                    <span className="text-xs text-[var(--second-color)]">
                      Pending approval
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section
          aria-label="Accepted Friends"
          data-testid="friends-list-section"
          className="rounded-[20px] border-4 border-[var(--third-color)] p-6"
        >
          <h2 className="border-b-2 border-[var(--third-color)] pb-1 text-2xl font-medium">
            Friends ({friends.length})
          </h2>

          {friends.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--second-color)]">
              You have no friends yet. Share your invite link to get started!
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {friends.map((friend) => (
                <li
                  key={friend.id}
                  data-testid={`friend-row-${friend.username}`}
                  className="flex items-center justify-between gap-3 rounded-[10px] border-2 border-[var(--third-color)] p-3"
                >
                  <span className="font-medium text-[#111827]">
                    {friend.username}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveFriend(friend)}
                    disabled={busyId === friend.id}
                    data-testid="remove-friend-btn"
                    className="cursor-pointer rounded-[10px] border-2 border-[var(--second-color)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--second-color)] disabled:opacity-60"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
