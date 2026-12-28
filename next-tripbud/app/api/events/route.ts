import { NextResponse } from 'next/server';
import { dummyEvents } from '@/lib/placeholder-data';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tripId = searchParams.get('tripId');
  const events = dummyEvents.filter(e => e.tripId === tripId);
  return NextResponse.json(events);
}

export async function POST(request: Request) {
  const event = await request.json();
  dummyEvents.push(event);
  return NextResponse.json(event);
}
