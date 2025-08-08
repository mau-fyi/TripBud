"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import type { Trip, Event } from "@/lib/definitions";

export default function TripDashboardPage() {
  const [userName, setUserName] = useState("testuser");
  const [trip, setTrip] = useState<Trip | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const router = useRouter();
  const params = useParams();
  const { tripId } = params;

  useEffect(() => {
    
  }, [tripId]);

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
          Dashboard
        </Link>
      </div>

      <div className="row">
        <div className="col">
          <h1 className="text-[var(--third-color)] text-3xl mt-[5vh]">
            Trip to{" "}
            <span className="text-[var(--main-color)]" id="destination">
              {trip?.title}
            </span>
          </h1>
        </div>
        <div className="col">
          <Link
            href={`/trip/${tripId}/event/create`}
            className="btn bg-[var(--third-color)] text-white rounded-lg px-4 py-2 min-w-[8vw]"
          >
            Create New Event
          </Link>
        </div>
      </div>

      <div className="row">
        <div className="col">
          <div className="flex flex-col items-center min-h-[60vh] w-[40vw]">
            <h3 className="text-xl border-b-2 border-[var(--third-color)] p-0.5 w-4/5 text-left">
              Trip Info
            </h3>
            <div className="flex flex-col items-start justify-around text-lg font-normal w-4/5">
              <div className="my-0.5 overflow-auto">
                <span className="">Total Budget $</span>
                <span
                  className="text-[var(--second-color)] px-2"
                  id="totalBudget"
                >
                  {trip?.totalBudget}
                </span>
              </div>

              <div className="my-0.5 overflow-auto">
                <span className="">Date: </span>
                <span
                  className="text-[var(--second-color)] px-2"
                  id="startDate"
                >
                  {trip ? new Date(trip.start).toDateString() : ""}
                </span>
                <span className=""> to </span>
                <span className="text-[var(--second-color)] px-2" id="endDate">
                  {trip ? new Date(trip.end).toDateString() : ""}
                </span>
              </div>

              <div className="my-0.5 overflow-auto">
                <span className="">Participants: </span>
                <span
                  className="text-[var(--second-color)] px-2"
                  id="participants"
                >
                  {trip?.names.join(", ")}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center min-h-[60vh] w-[40vw]">
            <h3 className="text-xl border-b-2 border-[var(--third-color)] p-0.5 w-4/5 text-left">
              Events
            </h3>
            <div
              id="events-div"
              className="flex flex-wrap justify-around content-center w-4/5"
            >
              {events.map((event) => (
                <div
                  key={event.eventID}
                  className="border-2 border-[var(--third-color)] rounded-lg m-2 p-2 w-[10vw]"
                >
                  <h3 className="text-base">{event.title}</h3>
                  <p className="text-sm">
                    Estimated Cost $ {event.estimatedCost}
                  </p>
                  <p className="text-sm">Location: {event.location}</p>
                  <p className="text-sm">
                    {new Date(event.date).toDateString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
