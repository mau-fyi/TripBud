"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";

export default function CreateEventPage() {
  const [userName, setUserName] = useState("testuser");
  const [tripTitle, setTripTitle] = useState("Paris Adventure");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const router = useRouter();
  const params = useParams();
  const { tripId } = params;

  const handleCreateEvent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    console.log("Creating event with the following data:");
    console.log({ tripId, title, date, location, estimatedCost });

    setSuccess("Event creation simulated! Check the console for the data.");
    setTimeout(() => {
      router.push(`/trip/${tripId}`);
    }, 2000);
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
        <button className="btn bg-white border-b-2 border-[var(--third-color)] cursor-pointer text-sm mr-8">
          Current trip:{" "}
          <span className="" id="tripTitle">
            {tripTitle}
          </span>
        </button>
        <Link
          href="/"
          className="btn bg-[var(--third-color)] text-white rounded-lg px-4 py-2 min-w-[8vw]"
        >
          Back to Dashboard
        </Link>
      </div>

      <h1 className="text-[var(--third-color)] text-[var(--big-font)] text-center mt-[10vh]">
        Add a New Event
      </h1>
      <div className="flex flex-col items-center justify-center">
        {error && <div className="text-red-700">{error}</div>}
        {success && <div className="text-green-700">{success}</div>}

        <form
          onSubmit={handleCreateEvent}
          className="flex flex-col items-center"
        >
          <div className="mt-2.5 relative">
            <h3 className="text-[var(--second-color)] text-lg">Title</h3>
            <input
              id="input-title"
              type="text"
              placeholder="e.g. "
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border-none border-b-2 border-[var(--second-color)] text-base px-0 py-1 my-2 outline-none resize-none w-[30vw]"
            />
          </div>

          <div className="mt-2.5 relative">
            <h3 className="text-[var(--second-color)] text-lg">Date</h3>
            <input
              id="input-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="border-none border-b-2 border-[var(--second-color)] text-base px-0 py-1 my-2 outline-none resize-none w-[30vw]"
            />
          </div>

          <div className="mt-2.5 relative">
            <h3 className="text-[var(--second-color)] text-lg">Location</h3>
            <input
              id="input-location"
              type="text"
              placeholder="e.g."
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="border-none border-b-2 border-[var(--second-color)] text-base px-0 py-1 my-2 outline-none resize-none w-[30vw]"
            />
          </div>

          <div className="mt-2.5 relative">
            <h3 className="text-[var(--second-color)] text-lg">Event budget</h3>
            <input
              id="input-estimatedCost"
              type="text"
              placeholder="e.g. 500"
              required
              value={estimatedCost}
              onChange={(e) => setEstimatedCost(e.target.value)}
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
