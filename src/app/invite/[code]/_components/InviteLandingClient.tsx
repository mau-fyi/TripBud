"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  clearPendingInviteCookieClient,
  FriendInviteModal,
  setPendingInviteCookieClient,
} from "@/app/_components/FriendInviteModal";
import type { FriendInvitePreviewDto } from "@/contracts/friends";

type InviteLandingClientProps =
  | {
      mode: "guest";
      preview: FriendInvitePreviewDto;
    }
  | {
      mode: "actionable";
      preview: FriendInvitePreviewDto;
    }
  | {
      mode: "info";
      title: string;
      message: string;
    };

export function InviteLandingClient(props: InviteLandingClientProps) {
  useEffect(() => {
    if (props.mode === "guest") {
      setPendingInviteCookieClient(props.preview.code);
      return;
    }
    if (props.mode === "info") {
      clearPendingInviteCookieClient();
      fetch("/api/friends/pending-invite", { method: "DELETE" }).catch(
        () => undefined,
      );
    }
  }, [props]);

  if (props.mode === "actionable") {
    return (
      <FriendInviteModal
        preview={props.preview}
        redirectAfterAction="/dashboard"
      />
    );
  }

  if (props.mode === "info") {
    return (
      <div
        data-testid="invite-info-card"
        className="w-full max-w-md rounded-[20px] border-4 border-[var(--third-color)] bg-white p-8 text-center"
      >
        <h1 className="text-3xl font-semibold text-[var(--third-color)]">
          {props.title}
        </h1>
        <p className="mt-4 text-base text-[var(--second-color)]">
          {props.message}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/friends"
            className="tb-btn-primary px-5 py-2.5 text-sm font-medium"
          >
            Go to Friends
          </Link>
          <Link
            href="/dashboard"
            className="rounded-[10px] border-2 border-[var(--third-color)] bg-white px-5 py-2.5 text-sm font-medium text-[var(--second-color)]"
          >
            Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="invite-landing-card"
      className="w-full max-w-md rounded-[20px] border-4 border-[var(--third-color)] bg-white p-8 text-center"
    >
      <p className="tb-home-title text-4xl font-bold">TripBud</p>
      <h1 className="mt-4 text-2xl font-semibold text-[var(--third-color)]">
        Friend Invite from {props.preview.inviterUsername}
      </h1>
      <p className="mt-3 text-base text-[var(--second-color)]">
        Sign up or log in to send a friend request to{" "}
        <span className="font-semibold text-[#111827]">
          {props.preview.inviterUsername}
        </span>
        . We&apos;ll remember this invite once you&apos;re signed in.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-4">
        <Link
          href="/signup"
          onClick={() => setPendingInviteCookieClient(props.preview.code)}
          className="tb-btn-primary px-6 py-2.5 text-sm font-medium"
        >
          Sign Up
        </Link>
        <Link
          href="/login"
          onClick={() => setPendingInviteCookieClient(props.preview.code)}
          className="rounded-[10px] border-2 border-[var(--third-color)] bg-white px-6 py-2.5 text-sm font-medium text-[var(--second-color)]"
        >
          Log In
        </Link>
      </div>
    </div>
  );
}
