"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { StatusMessage } from "@/app/_components/StatusMessage";
import { createTripRequestSchema, type TripDto } from "@/contracts/trips";
import { getTodayCalendarDate } from "@/domain/date";

export function CreateTripForm() {
  const router = useRouter();
  const today = getTodayCalendarDate();

  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [participants, setParticipants] = useState("");
  const [totalBudget, setTotalBudget] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleStartDateChange(nextStartDate: string) {
    setStartDate(nextStartDate);
    if (!nextStartDate || (endDate && endDate < nextStartDate)) {
      setEndDate("");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const parsedBudget = Number(totalBudget.trim());
    if (totalBudget.trim() === "" || Number.isNaN(parsedBudget)) {
      setError("Total budget must be a valid number.");
      return;
    }

    const validation = createTripRequestSchema.safeParse({
      title,
      startDate,
      endDate,
      totalBudget: parsedBudget,
      participants,
    });

    if (!validation.success) {
      setError(
        validation.error.issues[0]?.message ?? "Please check your trip details.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(payload?.error?.message ?? "Could not create trip.");
        return;
      }

      const created = (await response.json()) as TripDto;
      setSuccess("Success!");
      router.push(`/trip/${created.id}/event/create`);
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
          htmlFor="text-input-title"
          className="block text-xl font-medium text-[var(--second-color)]"
        >
          Trip name
        </label>
        <input
          id="text-input-title"
          name="title"
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={submitting}
          className="tb-input mt-2 w-full py-1.5 text-base"
        />
      </div>

      <div>
        <p className="text-xl font-medium text-[var(--second-color)]">Date</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label htmlFor="text-input-start-date" className="text-base">
            from
          </label>
          <input
            id="text-input-start-date"
            name="startDate"
            type="date"
            required
            min={today}
            value={startDate}
            onChange={(e) => handleStartDateChange(e.target.value)}
            disabled={submitting}
            className="tb-input flex-1 py-1.5 text-base"
          />
          <label htmlFor="text-input-end-date" className="text-base">
            to
          </label>
          <input
            id="text-input-end-date"
            name="endDate"
            type="date"
            required
            min={startDate || today}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            disabled={submitting || !startDate}
            className="tb-input flex-1 py-1.5 text-base disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="text-input-participants"
          className="block text-xl font-medium text-[var(--second-color)]"
        >
          Participants
        </label>
        <input
          id="text-input-participants"
          name="participants"
          type="text"
          placeholder="Add multiple names separated by comma e.g. alice, bob"
          value={participants}
          onChange={(e) => setParticipants(e.target.value)}
          disabled={submitting}
          className="tb-input mt-2 w-full py-1.5 text-base"
        />
      </div>

      <div>
        <label
          htmlFor="text-input-totalBudget"
          className="block text-xl font-medium text-[var(--second-color)]"
        >
          Total Budget
        </label>
        <input
          id="text-input-totalBudget"
          name="totalBudget"
          type="text"
          inputMode="decimal"
          placeholder="e.g. 1000"
          required
          value={totalBudget}
          onChange={(e) => setTotalBudget(e.target.value)}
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
