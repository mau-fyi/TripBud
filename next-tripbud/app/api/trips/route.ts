import { NextResponse } from 'next/server';
import { dummyTrips } from '@/lib/placeholder-data';

export async function GET() {
  return NextResponse.json(dummyTrips);
}

export async function POST(request: Request) {
  const trip = await request.json();
  dummyTrips.push(trip);
  return NextResponse.json(trip);
}
