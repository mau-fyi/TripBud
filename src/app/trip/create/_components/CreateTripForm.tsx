"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { StatusMessage } from "@/app/_components/StatusMessage";
import type { FriendDto } from "@/contracts/friends";
import { createTripRequestSchema, type TripDto } from "@/contracts/trips";
import { getTodayCalendarDate } from "@/domain/date";
import { parseParticipantUsernames } from "@/domain/validation";

interface CreateTripFormProps {
  initialFriends?: FriendDto[];
}

export function CreateTripForm({ initialFriends = [] }: CreateTripFormProps) {
  const router = useRouter();
  const today = getTodayCalendarDate();

  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [participantInput, setParticipantInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [totalBudget, setTotalBudget] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedLower = useMemo(
    () => new Set(selectedFriends.map((u) => u.toLowerCase())),
    [selectedFriends],
  );

  const filteredSuggestions = useMemo(() => {
    const query = participantInput.trim().toLowerCase();
    return initialFriends.filter((friend) => {
      if (selectedLower.has(friend.username.toLowerCase())) {
        return false;
      }
      if (!query) {
        return true;
      }
      return friend.username.toLowerCase().includes(query);
    });
  }, [initialFriends, participantInput, selectedLower]);

  function handleStartDateChange(nextStartDate: string) {
    setStartDate(nextStartDate);
    if (!nextStartDate || (endDate && endDate < nextStartDate)) {
      setEndDate("");
    }
  }

  function handleSelectFriend(username: string) {
    if (!selectedLower.has(username.toLowerCase())) {
      setSelectedFriends((prev) => [...prev, username]);
    }
    setParticipantInput("");
    setShowSuggestions(false);
  }

  function handleRemoveFriendChip(username: string) {
    setSelectedFriends((prev) =>
      prev.filter((item) => item.toLowerCase() !== username.toLowerCase()),
    );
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

    const typedParticipants = parseParticipantUsernames(participantInput);
    const combinedParticipants = [...selectedFriends, ...typedParticipants];

    const validation = createTripRequestSchema.safeParse({
      title,
      startDate,
      endDate,
      totalBudget: parsedBudget,
      participants: combinedParticipants,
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

  const listboxOpen =
    showSuggestions &&
    (participantInput.trim().length > 0 || filteredSuggestions.length > 0);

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

      <div className="relative">
        <label
          htmlFor="text-input-participants"
          className="block text-xl font-medium text-[var(--second-color)]"
        >
          Participants (Friends)
        </label>

        {selectedFriends.length > 0 ? (
          <div
            data-testid="selected-participant-chips"
            className="mt-2 flex flex-wrap gap-2"
          >
            {selectedFriends.map((username) => (
              <span
                key={username}
                data-testid={`participant-chip-${username}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--main-color)] px-3 py-1 text-sm font-medium text-white"
              >
                {username}
                <button
                  type="button"
                  aria-label={`Remove ${username}`}
                  onClick={() => handleRemoveFriendChip(username)}
                  className="cursor-pointer rounded-full px-1 text-xs font-bold hover:bg-black/15"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <input
          id="text-input-participants"
          name="participants"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={listboxOpen}
          aria-controls="friend-suggestions-listbox"
          autoComplete="off"
          placeholder={
            initialFriends.length > 0
              ? "Search your friends to add..."
              : "Add friends first to invite companions"
          }
          value={participantInput}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => {
            setTimeout(() => setShowSuggestions(false), 150);
          }}
          onChange={(e) => {
            setParticipantInput(e.target.value);
            setShowSuggestions(true);
          }}
          disabled={submitting}
          className="tb-input mt-2 w-full py-1.5 text-base"
        />

        {listboxOpen ? (
          <ul
            id="friend-suggestions-listbox"
            role="listbox"
            data-testid="friend-suggestions"
            className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-[10px] border-2 border-[var(--third-color)] bg-white shadow-md"
          >
            {filteredSuggestions.length > 0 ? (
              filteredSuggestions.map((friend) => (
                <li key={friend.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    data-testid={`friend-suggestion-${friend.username}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectFriend(friend.username);
                    }}
                    className="w-full cursor-pointer px-4 py-2 text-left text-sm text-[#111827] hover:bg-[var(--beige-color)]"
                  >
                    {friend.username}
                  </button>
                </li>
              ))
            ) : (
              <li className="px-4 py-2 text-sm text-[var(--second-color)]">
                No matching friends found.
              </li>
            )}
          </ul>
        ) : null}

        {initialFriends.length === 0 ? (
          <p className="mt-1.5 text-xs text-[var(--second-color)]">
            Only accepted friends can be added to a trip.{" "}
            <Link href="/friends" className="underline">
              Manage friends
            </Link>
          </p>
        ) : null}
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
