import type { Metadata } from "next";
import { listUserTripsUseCase } from "@/application/use-cases";
import { PageHeader } from "@/app/_components/PageHeader";
import { requireServerSessionUser } from "@/app/_lib/session";
import { getNextRequestContainer } from "@/infrastructure/container";
import { DashboardClient } from "./_components/DashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard | TripBud",
};

export default async function DashboardPage() {
  const user = await requireServerSessionUser();
  const container = await getNextRequestContainer();
  const trips = await listUserTripsUseCase(container, user);

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        username={user.username}
        links={[{ href: "/trip/create", label: "Create a Trip" }]}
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
    </div>
  );
}
