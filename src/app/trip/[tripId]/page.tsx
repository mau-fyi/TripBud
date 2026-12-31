import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getTripByIdUseCase,
  listTripEventsUseCase,
} from "@/application/use-cases";
import { PageHeader } from "@/app/_components/PageHeader";
import { requireServerSessionUser } from "@/app/_lib/session";
import {
  ForbiddenError,
  formatCalendarDateForDisplay,
  NotFoundError,
} from "@/domain";
import { getNextRequestContainer } from "@/infrastructure/container";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trip Dashboard | TripBud",
};

export default async function TripDashboardPage({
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
            links={[{ href: "/dashboard", label: "Dashboard" }]}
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

  const events = await listTripEventsUseCase(container, user, trip.id);

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        username={user.username}
        links={[{ href: "/dashboard", label: "Dashboard" }]}
      />

      <main className="mx-auto max-w-6xl px-4">
        <div className="my-6 flex flex-col items-center gap-4">
          <h1 className="mt-4 text-center text-4xl font-semibold text-[var(--third-color)] md:text-5xl">
            Trip to{" "}
            <span id="destination" className="text-[var(--main-color)]">
              {trip.title}
            </span>
          </h1>
          <Link
            href={`/trip/${trip.id}/event/create`}
            className="tb-btn-primary px-5 py-2.5 text-sm font-medium"
          >
            Create New Event
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-10 md:grid-cols-2">
          <section className="flex min-h-[50vh] flex-col items-center">
            <h2 className="w-4/5 border-b-2 border-[var(--third-color)] pb-1 text-left text-2xl font-medium">
              Trip Info
            </h2>

            <div className="mt-4 flex w-4/5 flex-col gap-3 text-lg">
              <div>
                <span>Total Budget $</span>
                <span
                  id="totalBudget"
                  className="px-2 text-[var(--second-color)]"
                >
                  {trip.totalBudget}
                </span>
              </div>

              <div>
                <span>Date:</span>
                <span
                  id="startDate"
                  className="px-2 text-[var(--second-color)]"
                >
                  {formatCalendarDateForDisplay(trip.startDate)}
                </span>
                <span>to</span>
                <span id="endDate" className="px-2 text-[var(--second-color)]">
                  {formatCalendarDateForDisplay(trip.endDate)}
                </span>
              </div>

              <div className="break-words">
                <span>Participants:</span>
                <span
                  id="participants"
                  className="px-2 text-[var(--second-color)]"
                >
                  {trip.participants.map((p) => p.username).join(", ")}
                </span>
              </div>
            </div>
          </section>

          <section className="flex min-h-[50vh] flex-col items-center">
            <h2 className="w-4/5 border-b-2 border-[var(--third-color)] pb-1 text-left text-2xl font-medium">
              Events
            </h2>

            <div
              id="events-div"
              className="mt-4 flex w-4/5 flex-wrap justify-start gap-4"
            >
              {events.length === 0 ? (
                <p className="text-base text-[var(--second-color)]">
                  No Event exist. Please Create One.
                </p>
              ) : (
                events.map((event) => (
                  <article
                    key={event.id}
                    data-testid={`event-card-${event.id}`}
                    className="w-full max-w-[220px] rounded-[10px] border-2 border-[var(--third-color)] p-3"
                  >
                    <h3 className="text-base font-semibold">{event.title}</h3>
                    <p className="mt-1 text-sm">
                      Estimated Cost $ {event.estimatedCost}
                    </p>
                    <p className="text-sm">Location: {event.location}</p>
                    <p className="mt-1 text-sm text-[var(--second-color)]">
                      {formatCalendarDateForDisplay(event.date)}
                    </p>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
