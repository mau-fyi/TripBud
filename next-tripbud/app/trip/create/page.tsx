"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Trip } from "@/lib/definitions";

export default function CreateTripPage() {
  const [userName, setUserName] = useState("testuser");
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [participants, setParticipants] = useState("");
  const [totalBudget, setTotalBudget] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const router = useRouter();

  const handleCreateTrip = async (e) => {
    e.preventDefault();

    const newTrip: Omit<Trip, 'id'> = {
      name: title,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      participants: participants.split(',').map(name => ({ id: '', name, email: '' })),
      totalBudget: parseFloat(totalBudget),
    };

    const response = await fetch('/api/trips', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(newTrip),
    });

    if (response.ok) {
      setSuccess("Trip creation simulated! Check the console for the data.");
      setTimeout(() => {
        router.push("/");
      }, 2000);
    } else {
      setError('Something went wrong!');
    }
  };

  return (
    <>
      <div className="header">
        <button className="btn bg-white border-b-2 border-[var(--third-color)] cursor-pointer text-sm mr-8">
          Hi{" "}
          <span className="" id="nameSpan">
            {userName}
          </span>
          !
        </button>
        <Link
          href="/"
          className="btn bg-[var(--third-color)] text-white rounded-lg px-4 py-2 min-w-[8vw]"
        >
          Back to Dashboard
        </Link>
      </div>

      <h1 className="text-[var(--third-color)] text-[var(--big-font)] text-center mt-[10vh]">
        Add a New Trip
      </h1>
      <div className="flex flex-col items-center justify-center">
        {error && <div className="text-red-700">{error}</div>}
        {success && <div className="text-green-700">{success}</div>}

        <form
          onSubmit={handleCreateTrip}
          className="flex flex-col items-center"
        >
          <div className="mt-2.5 relative">
            <h3 className="text-[var(--second-color)] text-lg">Trip name </h3>
            <input
              id="text-input-title"
              type="text"
              placeholder=""
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border-none border-b-2 border-[var(--second-color)] text-base px-0 py-1 my-2 outline-none resize-none w-[30vw]"
            />
          </div>

          <div className="mt-2.5 relative">
            <h3 className="text-[var(--second-color)] text-lg">Date</h3>
            <label className="text-base my-2 p-1">from </label>
            <input
              id="text-input-start-date"
              type="date"
              placeholder="Start date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border-none border-b-2 border-[var(--second-color)] text-base px-0 py-1 my-2 outline-none resize-none w-[13.5vw]"
            />
            <label className="text-base my-2 p-1"> to </label>
            <input
              id="text-input-end-date"
              type="date"
              placeholder="End date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border-none border-b-2 border-[var(--second-color)] text-base px-0 py-1 my-2 outline-none resize-none w-[13.5vw]"
            />
          </div>

          <div className="mt-2.5 relative">
            <h3 className="text-[var(--second-color)] text-lg">Participants</h3>
            <input
              id="text-input-participants"
              type="text"
              placeholder="Add multiple names separated by comma e.g. Pactrick, Olivia"
              value={participants}
              onChange={(e) => setParticipants(e.target.value)}
              className="border-none border-b-2 border-[var(--second-color)] text-base px-0 py-1 my-2 outline-none resize-none w-[30vw]"
            />
          </div>
          <div className="mt-2.5 relative">
            <h3 className="text-[var(--second-color)] text-lg">
              Total Budget{" "}
            </h3>
            <input
              id="text-input-totalBudget"
              type="text"
              placeholder="e.g. 1000"
              required
              value={totalBudget}
              onChange={(e) => setTotalBudget(e.target.value)}
              className="border-none border-b-2 border-[var(--second-color)] text-base px-0 py-1 my-2 outline-none resize-none w-[30vw]"
            />
          </div>

          <button
            className="btn rounded-xl h-[5vh] my-2 w-[30vw] bg-[var(--third-color)] text-white"
            type="submit"
          >
            Submit
          </button>
        </form>
      </div>
    </>
  );
}
