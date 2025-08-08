export type Trip = {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  totalBudget: number;
  participants: Participant[];
};

export type Event = {
  id: string;
  tripId: string;
  name: string;
  startTime: Date;
  endTime: Date;
  location: string;
  description: string;
  estimatedCost: number;
};

export type Participant = {
  id: string;
  name: string;
  email: string;
};