import type { Metadata } from "next";
import {
  getOrCreateInviteLinkUseCase,
  listFriendRequestsUseCase,
  listFriendsUseCase,
} from "@/application/use-cases";
import { PageHeader } from "@/app/_components/PageHeader";
import { requireServerSessionUser } from "@/app/_lib/session";
import { getNextRequestContainer } from "@/infrastructure/container";
import { FriendsClient } from "./_components/FriendsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Friends | TripBud",
};

export default async function FriendsPage() {
  const user = await requireServerSessionUser();
  const container = await getNextRequestContainer();

  const [inviteLink, friends, requests] = await Promise.all([
    getOrCreateInviteLinkUseCase(container, user),
    listFriendsUseCase(container, user),
    listFriendRequestsUseCase(container, user),
  ]);

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        username={user.username}
        links={[
          { href: "/dashboard", label: "Dashboard" },
          { href: "/trip/create", label: "Create a Trip" },
        ]}
        showLogout
      />

      <main className="mx-auto max-w-5xl px-4">
        <div className="my-6 flex flex-col items-center">
          <h1 className="mt-4 text-4xl font-semibold text-[var(--third-color)] md:text-5xl">
            Friends
          </h1>
        </div>

        <FriendsClient
          initialInviteLink={inviteLink}
          initialFriends={friends}
          initialRequests={requests}
        />
      </main>
    </div>
  );
}
