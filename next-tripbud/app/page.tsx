"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function DashboardPage() {
  const [userName, setUserName] = useState("testuser");
  const [trips, setTrips] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [budget, setBudget] = useState(null);
  const router = useRouter();

  useEffect(() => {
    // Dummy trips data
    const dummyTrips = [
      {
        tripID: "1",
        title: "Paris Adventure",
        totalBudget: 2000,
        start: "2025-08-15T00:00:00.000Z",
        end: "2025-08-22T00:00:00.000Z",
        names: ["Alice", "Bob"],
      },
      {
        tripID: "2",
        title: "Tokyo Exploration",
        totalBudget: 3500,
        start: "2025-09-10T00:00:00.000Z",
        end: "2025-09-20T00:00:00.000Z",
        names: ["Charlie", "David"],
      },
    ];
    setTrips(dummyTrips);
  }, []);

  const handleTripClick = (trip) => {
    setSelectedTrip(trip);
    // Dummy budget data
    const dummyBudget = {
      title: trip.title,
      tripBudget: trip.totalBudget,
      contribution: trip.totalBudget / trip.names.length,
    };
    setBudget(dummyBudget);
    sessionStorage.setItem("tripId", trip.tripID);
    sessionStorage.setItem("tripTitle", trip.title);
  };

  const handleLogout = () => {
    sessionStorage.clear();
    router.push("/welcome"); // Changed to /welcome
  };

  return (
    <div className="container">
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
          className="btn bg-[var(--third-color)] text-white rounded-lg px-4 py-2 min-w-[8vw]"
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
                  key={trip.tripID}
                  className={`flex flex-col border-2 border-[var(--third-color)] rounded-lg cursor-pointer my-4 p-4 w-[15vw] ${
                    selectedTrip?.tripID === trip.tripID
                      ? "bg-[var(--main-color)] text-[var(--beige-color)]"
                      : ""
                  }`}
                  onClick={() => handleTripClick(trip)}
                >
                  <h3 className="text-base">{trip.title}</h3>
                  <p className="text-sm">Budget $ {trip.totalBudget}</p>
                  <p className="text-sm">
                    From {new Date(trip.start).toDateString()}
                  </p>
                  <p className="text-sm">
                    To {new Date(trip.end).toDateString()}
                  </p>
                  <Link
                    href={`/trip/${trip.tripID}`}
                    className={`btn bg-[var(--third-color)] text-white rounded-lg px-4 py-2 min-w-[8vw] transition-opacity duration-300 ${
                      selectedTrip?.tripID === trip.tripID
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
              {budget ? (
                <>
                  <p className="text-black text-xl font-medium">Trip To</p>
                  <p className="text-[var(--main-color)] text-2xl font-semibold">
                    {budget.title}
                  </p>
                  <p className="text-black text-xl font-medium">Trip Budget</p>
                  <p className="text-[var(--main-color)] text-2xl font-semibold">
                    $ {budget.tripBudget}
                  </p>
                  <p className="text-black text-xl font-medium">
                    Your Expected Contribution
                  </p>
                  <p className="text-[var(--main-color)] text-2xl font-semibold">
                    $ {budget.contribution}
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
    </div>
  );
}
