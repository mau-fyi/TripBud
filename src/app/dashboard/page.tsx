import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  listUserTripsUseCase,
  resolvePendingInviteForUserUseCase,
} from "@/application/use-cases";
import {
  PENDING_INVITE_COOKIE_NAME,
  type FriendInvitePreviewDto,
} from "@/contracts/friends";
import { PageHeader } from "@/app/_components/PageHeader";
import { requireServerSessionUser } from "@/app/_lib/session";
import { getNextRequestContainer } from "@/infrastructure/container";
import { DashboardClient } from "./_components/DashboardClient";
import { DashboardPendingInvite } from "./_components/DashboardPendingInvite";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard | TripBud",
};

export default async function DashboardPage() {
  const user = await requireServerSessionUser();
  const container = await getNextRequestContainer();
  const trips = await listUserTripsUseCase(container, user);

  const cookieStore = await cookies();
  const pendingInviteCode = cookieStore.get(PENDING_INVITE_COOKIE_NAME)?.value;
  let initialPendingInvite: FriendInvitePreviewDto | null = null;
  let clearStaleCookie = false;

  if (pendingInviteCode) {
    const resolution = await resolvePendingInviteForUserUseCase(
      container,
      user,
      pendingInviteCode,
    );
    if (resolution.status === "actionable") {
      initialPendingInvite = resolution.preview;
    } else {
      clearStaleCookie = true;
    }
  }

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        username={user.username}
        links={[
          { href: "/friends", label: "Friends" },
          { href: "/trip/create", label: "Create a Trip" },
        ]}
        showLogout
      />

      <main className="mx-auto max-w-6xl px-4">
        <div className="my-6 flex flex-col items-center">
          <h1 className="mt-4 text-4xl font-semibold text-[var(--third-color)] md:text-5xl">
            Dashboard
          </h1>
        </div>

        <DashboardClient initialTrips={trips} />
      </main>

      <DashboardPendingInvite
        initialPendingInvite={initialPendingInvite}
        clearStaleCookie={clearStaleCookie}
      />
    </div>
  );
}
