"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { StatusMessage } from "@/app/_components/StatusMessage";
import { createEventRequestSchema } from "@/contracts/events";
import type { TripDto } from "@/contracts/trips";
import { isDateWithinRange } from "@/domain/date";

interface CreateEventFormProps {
  trip: TripDto;
}

export function CreateEventForm({ trip }: CreateEventFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const parsedCost = Number(estimatedCost.trim());
    if (estimatedCost.trim() === "" || Number.isNaN(parsedCost)) {
      setError("Event budget must be a valid number.");
      return;
    }

    const validation = createEventRequestSchema.safeParse({
      title,
      date,
      location,
      estimatedCost: parsedCost,
    });

    if (!validation.success) {
      setError(
        validation.error.issues[0]?.message ?? "Please check your event details.",
      );
      return;
    }

    if (!isDateWithinRange(validation.data.date, trip.startDate, trip.endDate)) {
      setError(
        `Event date must be within the trip dates (${trip.startDate} to ${trip.endDate}).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/trips/${trip.id}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not create event.");
        return;
      }

      setSuccess("Success!");
      router.push(`/trip/${trip.id}`);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-8 flex w-full max-w-lg flex-col gap-5"
      noValidate
    >
      <div id="status-msg" className="min-h-6 text-center">
        {error ? <StatusMessage kind="error" message={error} /> : null}
        {success ? <StatusMessage kind="success" message={success} /> : null}
      </div>

      <div>
        <label
          htmlFor="input-title"
          className="block text-xl font-medium text-[var(--second-color)]"
        >
          Title
        </label>
        <input
          id="input-title"
          name="title"
          type="text"
          placeholder="e.g. Eiffel Tower Visit"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={submitting}
          className="tb-input mt-2 w-full py-1.5 text-base"
        />
      </div>

      <div>
        <label
          htmlFor="input-date"
          className="block text-xl font-medium text-[var(--second-color)]"
        >
          Date
        </label>
        <input
          id="input-date"
          name="date"
          type="date"
          required
          min={trip.startDate}
          max={trip.endDate}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          disabled={submitting}
          className="tb-input mt-2 w-full py-1.5 text-base"
        />
      </div>

      <div>
        <label
          htmlFor="input-location"
          className="block text-xl font-medium text-[var(--second-color)]"
        >
          Location
        </label>
        <input
          id="input-location"
          name="location"
          type="text"
          placeholder="e.g. Paris, France"
          required
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          disabled={submitting}
          className="tb-input mt-2 w-full py-1.5 text-base"
        />
      </div>

      <div>
        <label
          htmlFor="input-estimatedCost"
          className="block text-xl font-medium text-[var(--second-color)]"
        >
          Event budget
        </label>
        <input
          id="input-estimatedCost"
          name="estimatedCost"
          type="text"
          inputMode="decimal"
          placeholder="e.g. 500"
          required
          value={estimatedCost}
          onChange={(e) => setEstimatedCost(e.target.value)}
          disabled={submitting}
          className="tb-input mt-2 w-full py-1.5 text-base"
        />
      </div>

      <button
        id="submit-btn"
        type="submit"
        disabled={submitting}
        className="tb-btn-primary mt-4 w-full rounded-[20px] py-3 text-base font-medium"
      >
        {submitting ? "Creating..." : "Submit"}
      </button>
    </form>
  );
}
