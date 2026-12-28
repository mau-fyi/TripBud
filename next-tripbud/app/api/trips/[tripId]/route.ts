import { NextResponse } from 'next/server';
import { dummyTrips } from '@/lib/placeholder-data';

export async function GET(request: Request, { params }: { params: { tripId: string } }) {
  const trip = dummyTrips.find(t => t.id === params.tripId);
  if (trip) {
    return NextResponse.json(trip);
  } else {
    return new Response('Trip not found', { status: 404 });
  }
}
