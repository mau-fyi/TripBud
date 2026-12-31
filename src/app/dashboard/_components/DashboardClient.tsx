"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { BudgetSummaryDto } from "@/contracts/budget";
import type { TripDto } from "@/contracts/trips";
import { formatCalendarDateForDisplay } from "@/domain/date";

interface DashboardClientProps {
  initialTrips: TripDto[];
}

export function DashboardClient({ initialTrips }: DashboardClientProps) {
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [budget, setBudget] = useState<BudgetSummaryDto | null>(null);
  const [loadingBudget, setLoadingBudget] = useState(false);
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function handleSelectTrip(trip: TripDto) {
    setSelectedTripId(trip.id);
    setBudget(null);
    setBudgetError(null);
    setLoadingBudget(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`/api/trips/${trip.id}/budget`, {
        signal: controller.signal,
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setBudgetError(
          payload?.error?.message ?? "Could not load budget information.",
        );
        return;
      }

      const data = (await response.json()) as BudgetSummaryDto;
      setBudget(data);
    } catch (error) {
      if ((error as { name?: string })?.name === "AbortError") {
        return;
      }
      setBudgetError("Network error while loading budget.");
    } finally {
      if (!controller.signal.aborted) {
        setLoadingBudget(false);
      }
    }
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-10 md:grid-cols-2">
      <section
        aria-label="Trips"
        className="flex min-h-[60vh] flex-col items-center rounded-[20px] border-4 border-[var(--third-color)] p-6"
      >
        <h2 className="border-b-2 border-[var(--third-color)] pb-1 text-2xl font-medium">
          Trips
        </h2>

        <div
          id="trips-div"
          className="mt-6 flex w-full flex-wrap items-start justify-around gap-4"
        >
          {initialTrips.length === 0 ? (
            <p className="mt-8 text-center text-lg text-[var(--second-color)]">
              No Trip exist. Please Create One.
            </p>
          ) : (
            initialTrips.map((trip) => {
              const isSelected = selectedTripId === trip.id;
              return (
                <div
                  key={trip.id}
                  role="button"
                  tabIndex={0}
                  data-testid={`trip-card-${trip.id}`}
                  data-selected={isSelected ? "true" : "false"}
                  onClick={() => handleSelectTrip(trip)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectTrip(trip);
                    }
                  }}
                  className={`flex w-full max-w-[240px] cursor-pointer flex-col gap-1.5 rounded-[10px] border-2 border-[var(--third-color)] p-4 transition-colors ${
                    isSelected
                      ? "bg-[var(--main-color)] text-[var(--beige-color)]"
                      : "bg-white text-[#111827]"
                  }`}
                >
                  <h3 className="text-base font-semibold">{trip.title}</h3>
                  <p className="text-sm">Budget $ {trip.totalBudget}</p>
                  <p className="text-sm">
                    From {formatCalendarDateForDisplay(trip.startDate)}
                  </p>
                  <p className="text-sm">
                    To {formatCalendarDateForDisplay(trip.endDate)}
                  </p>

                  {isSelected ? (
                    <Link
                      href={`/trip/${trip.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="tb-btn-primary mt-2 inline-block px-4 py-2 text-center text-sm font-medium"
                    >
                      Go To Trip
                    </Link>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </section>

      <section
        aria-label="Budget"
        className="flex min-h-[60vh] flex-col items-center rounded-[20px] border-4 border-[var(--third-color)] p-6"
      >
        <h2 className="border-b-2 border-[var(--third-color)] pb-1 text-2xl font-medium">
          Budget
        </h2>

        <div
          id="budget-div"
          data-testid="budget-panel"
          className="mt-8 flex flex-col items-center gap-3 text-center"
        >
          {!selectedTripId ? (
            <p className="text-xl text-[var(--second-color)]">
              Select a trip to begin!
            </p>
          ) : loadingBudget ? (
            <p className="text-lg text-[var(--second-color)]">Loading...</p>
          ) : budgetError ? (
            <p className="text-sm text-[#8b0000]" data-testid="budget-error">
              {budgetError}
            </p>
          ) : budget ? (
            <>
              <p className="text-xl font-medium text-black">Trip To</p>
              <p
                className="text-2xl font-semibold text-[var(--main-color)]"
                data-testid="budget-trip-title"
              >
                {budget.title}
              </p>

              <p className="mt-2 text-xl font-medium text-black">Trip Budget</p>
              <p
                className="text-2xl font-semibold text-[var(--main-color)]"
                data-testid="budget-trip-total"
              >
                $ {budget.tripBudget}
              </p>

              <p className="mt-2 text-xl font-medium text-black">
                Your Expected Contribution
              </p>
              <p
                className="text-2xl font-semibold text-[var(--main-color)]"
                data-testid="budget-contribution"
              >
                $ {budget.contribution}
              </p>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
