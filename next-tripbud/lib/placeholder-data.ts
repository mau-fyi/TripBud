import type { Trip, Event } from "@/lib/definitions";

export const dummyTrip: Trip = {
  id: "1",
  name: "Paris Adventure",
  totalBudget: 2000,
  startDate: new Date("2025-08-15T00:00:00.000Z"),
  endDate: new Date("2025-08-22T00:00:00.000Z"),
  participants: [
    { id: "1", name: "Alice", email: "" },
    { id: "2", name: "Bob", email: "" },
  ],
};

export const dummyTrips: Trip[] = [
  dummyTrip,
  {
    id: "2",
    name: "Tokyo Exploration",
    totalBudget: 3500,
    startDate: new Date("2025-09-10T00:00:00.000Z"),
    endDate: new Date("2025-09-20T00:00:00.000Z"),
    participants: [
      { id: "3", name: "Charlie", email: "" },
      { id: "4", name: "David", email: "" },
    ],
  },
];

export const dummyEvents: Event[] = [
  {
    id: "1",
    tripId: "1",
    name: "Eiffel Tower Visit",
    startTime: new Date("2025-08-16T10:00:00.000Z"),
    endTime: new Date("2025-08-16T12:00:00.000Z"),
    location: "Champ de Mars, 5 Avenue Anatole France, 75007 Paris, France",
    description: "A visit to the iconic Eiffel Tower.",
    estimatedCost: 50,
  },
  {
    id: "2",
    tripId: "1",
    name: "Louvre Museum Tour",
    startTime: new Date("2025-08-17T11:00:00.000Z"),
    endTime: new Date("2025-08-17T14:00:00.000Z"),
    location: "Rue de Rivoli, 75001 Paris, France",
    description: "A guided tour of the Louvre Museum.",
    estimatedCost: 75,
  },
  {
    id: "3",
    tripId: "2",
    name: "Shibuya Crossing Experience",
    startTime: new Date("2025-09-11T18:00:00.000Z"),
    endTime: new Date("2025-09-11T19:00:00.000Z"),
    location: "Shibuya Crossing, Tokyo, Japan",
    description: "Witnessing the famous Shibuya Scramble.",
    estimatedCost: 0,
  },
];
