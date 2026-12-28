"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { dummyTrips } from "@/lib/placeholder-data";
import { Trip } from "@/lib/definitions";

export default function DashboardPage() {
  const [userName, setUserName] = useState("testuser");
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const router = useRouter();

  useEffect(() => {
    const fetchTrips = async () => {
      const response = await fetch('/api/trips');
      const data = await response.json();
      setTrips(data);
    };
    fetchTrips();
  }, []);

  const handleTripClick = (trip: Trip) => {
    setSelectedTrip(trip);
  };

  const handleLogout = () => {
    router.push("/welcome"); // Changed to /welcome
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
          href="/trip/create"
          className="btn bg-[var(--third-color)] text-white rounded-lg px-4 py-2 min-w-[8vw] mr-8"
        >
          Create a Trip
        </Link>
        <button
          className="btn bg-[var(--third-color)] text-white rounded-lg px-4 py-2 min-w-[8vw]"
          onClick={handleLogout}
        >
          Log out
        </button>
      </div>

      <div className="row">
        <h1 className="text-[var(--third-color)] text-3xl mt-[5vh]">
          Dashboard
        </h1>
      </div>

      <div className="row">
        <div className="col">
          <div className="flex flex-col items-center border-4 border-[var(--third-color)] rounded-2xl min-h-[60vh] w-[40vw]">
            <h3 className="text-xl border-b-2 border-[var(--third-color)]">
              Trips
            </h3>
            <div
              id="trips-div"
              className="flex flex-wrap justify-around content-center gap-4"
            >
              {trips.map((trip) => (
                <div
                  key={trip.id}
                  className={`flex flex-col border-2 border-[var(--third-color)] rounded-lg cursor-pointer my-4 p-4 w-[15vw] ${
                    selectedTrip?.id === trip.id
                      ? "bg-[var(--main-color)] text-[var(--beige-color)]"
                      : ""
                  }`}
                  onClick={() => handleTripClick(trip)}
                >
                  <h3 className="text-base">{trip.name}</h3>
                  <p className="text-sm">Budget $ {trip.totalBudget}</p>
                  <p className="text-sm">
                    From {trip.startDate.toDateString()}
                  </p>
                  <p className="text-sm">To {trip.endDate.toDateString()}</p>
                  <Link
                    href={`/trip/${trip.id}`}
                    className={`btn bg-[var(--third-color)] text-white rounded-lg px-4 py-2 min-w-[8vw] transition-opacity duration-300 ${
                      selectedTrip?.id === trip.id
                        ? "opacity-100 pointer-events-auto"
                        : "opacity-0 pointer-events-none"
                    }`}
                  >
                    Go To Trip
                  </Link>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col items-center border-4 border-[var(--third-color)] rounded-2xl min-h-[60vh] w-[40vw]">
            <h3 className="text-xl border-b-2 border-[var(--third-color)]">
              Budget
            </h3>
            <div id="budget-div">
              {selectedTrip ? (
                <>
                  <p className="text-black text-xl font-medium">Trip To</p>
                  <p className="text-[var(--main-color)] text-2xl font-semibold">
                    {selectedTrip.name}
                  </p>
                  <p className="text-black text-xl font-medium">Trip Budget</p>
                  <p className="text-[var(--main-color)] text-2xl font-semibold">
                    $ {selectedTrip.totalBudget}
                  </p>
                  <p className="text-black text-xl font-medium">
                    Your Expected Contribution
                  </p>
                  <p className="text-[var(--main-color)] text-2xl font-semibold">
                    ${" "}
                    {
                      // TODO: Support opting out of specific events (meaning each user can have their own expected contribution)
                      (
                        selectedTrip.totalBudget /
                        selectedTrip.participants.length
                      ).toFixed(2)
                    }
                  </p>
                </>
              ) : (
                <p className="text-[var(--second-color)] text-xl">
                  Select a trip to begin!
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
