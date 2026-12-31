import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTripByIdUseCase } from "@/application/use-cases";
import { PageHeader } from "@/app/_components/PageHeader";
import { requireServerSessionUser } from "@/app/_lib/session";
import { ForbiddenError, NotFoundError } from "@/domain";
import { getNextRequestContainer } from "@/infrastructure/container";
import { CreateEventForm } from "./_components/CreateEventForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New Event | TripBud",
};

export default async function CreateEventPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requireServerSessionUser();
  const { tripId } = await params;
  const container = await getNextRequestContainer();

  let trip;
  try {
    trip = await getTripByIdUseCase(container, user, tripId);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    if (error instanceof ForbiddenError) {
      return (
        <div className="min-h-screen pb-12">
          <PageHeader
            username={user.username}
            links={[{ href: "/dashboard", label: "Back to Dashboard" }]}
          />
          <main className="mx-auto mt-16 max-w-xl px-4 text-center">
            <h1 className="text-3xl font-semibold text-[var(--third-color)]">
              Access Denied
            </h1>
            <p className="mt-4 text-[var(--second-color)]">
              You are not a participant of this trip.
            </p>
            <Link
              href="/dashboard"
              className="tb-btn-primary mt-6 inline-block px-6 py-2.5 text-sm font-medium"
            >
              Back to Dashboard
            </Link>
          </main>
        </div>
      );
    }
    throw error;
  }

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        username={user.username}
        currentTripTitle={trip.title}
        links={[{ href: "/dashboard", label: "Back to Dashboard" }]}
      />

      <main className="mx-auto flex max-w-2xl flex-col items-center px-4">
        <h1 className="mt-[6vh] text-center text-5xl font-semibold text-[var(--third-color)] md:text-6xl">
          Add a New Event
        </h1>

        <CreateEventForm trip={trip} />
      </main>
    </div>
  );
}
