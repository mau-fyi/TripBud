import type { Metadata } from "next";
import Link from "next/link";
import {
  getOptionalCurrentUserUseCase,
  resolvePendingInviteForUserUseCase,
} from "@/application/use-cases";
import { PageHeader } from "@/app/_components/PageHeader";
import { getNextRequestContainer } from "@/infrastructure/container";
import { InviteLandingClient } from "./_components/InviteLandingClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Friend Invite | TripBud",
};

export default async function FriendInvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const container = await getNextRequestContainer();
  const user = await getOptionalCurrentUserUseCase(container);

  if (!user) {
    const invite = await container.friendRepo.findInviteByCode(code);

    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        {invite ? (
          <InviteLandingClient
            mode="guest"
            preview={{ code: invite.code, inviterUsername: invite.username }}
          />
        ) : (
          <div
            data-testid="invite-invalid"
            className="w-full max-w-md rounded-[20px] border-4 border-[var(--third-color)] bg-white p-8 text-center"
          >
            <h1 className="text-2xl font-semibold text-[var(--third-color)]">
              Invite Link Invalid or Expired
            </h1>
            <p className="mt-3 text-base text-[var(--second-color)]">
              This friend invite link is no longer valid. Ask your friend for a
              fresh link.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/"
                className="tb-btn-primary px-5 py-2.5 text-sm font-medium"
              >
                Home
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  const resolution = await resolvePendingInviteForUserUseCase(
    container,
    user,
    code,
  );

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        username={user.username}
        links={[
          { href: "/friends", label: "Friends" },
          { href: "/dashboard", label: "Dashboard" },
        ]}
        showLogout
      />

      <main className="mx-auto mt-12 flex max-w-2xl flex-col items-center px-4">
        {resolution.status === "actionable" ? (
          <InviteLandingClient mode="actionable" preview={resolution.preview} />
        ) : resolution.status === "self" ? (
          <InviteLandingClient
            mode="info"
            title="This Is Your Invite Link"
            message="Share this link with friends so they can send you a friend request."
          />
        ) : resolution.status === "already_friends" ? (
          <InviteLandingClient
            mode="info"
            title="Already Friends"
            message={`You and ${resolution.inviterUsername} are already friends on TripBud.`}
          />
        ) : resolution.status === "already_pending" ? (
          <InviteLandingClient
            mode="info"
            title="Friend Request Pending"
            message={`There is already a pending friend request between you and ${resolution.inviterUsername}.`}
          />
        ) : (
          <div
            data-testid="invite-invalid"
            className="w-full max-w-md rounded-[20px] border-4 border-[var(--third-color)] bg-white p-8 text-center"
          >
            <h1 className="text-2xl font-semibold text-[var(--third-color)]">
              Invite Link Invalid or Expired
            </h1>
            <p className="mt-3 text-base text-[var(--second-color)]">
              This friend invite link is no longer valid. Ask your friend for a
              fresh link.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/dashboard"
                className="tb-btn-primary px-5 py-2.5 text-sm font-medium"
              >
                Dashboard
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
