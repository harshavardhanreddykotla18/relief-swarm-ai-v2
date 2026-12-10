import { NextResponse } from 'next/server';
import { getSwarmState, updateSwarmWeather } from '@/services/swarmStore';
import { fetchTelanganaWeather } from '@/services/weatherService';

/** Fetches latest Telangana weather (Open-Meteo or offline fixture fallback). */
export async function GET(): Promise<NextResponse> {
  const state = await getSwarmState();
  const weather = await fetchTelanganaWeather(fetch, state.weather);
  await updateSwarmWeather(weather);
  return NextResponse.json({ weather });
}
