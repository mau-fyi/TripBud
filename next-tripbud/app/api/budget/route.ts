import { NextResponse } from 'next/server';
import { dummyTrips } from '@/lib/placeholder-data';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tripId = searchParams.get('tripId');
  const trip = dummyTrips.find(t => t.id === tripId);
  if (trip) {
    const budget = {
      title: trip.name,
      tripBudget: trip.totalBudget,
      contribution: trip.totalBudget / trip.participants.length,
    };
    return NextResponse.json(budget);
  } else {
    return new Response('Trip not found', { status: 404 });
  }
}
