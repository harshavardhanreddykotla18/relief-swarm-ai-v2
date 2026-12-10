import type { Metadata } from 'next';
import React from 'react';
import { WeatherClient } from '@/components/WeatherClient';
import { getSwarmState } from '@/services/swarmStore';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Weather & Alerts',
  description: 'District-level monsoon rainfall, water level, and flood risk monitoring across Telangana.',
};

export default async function WeatherPage(): Promise<React.JSX.Element> {
  const state = await getSwarmState();
  return <WeatherClient initialWeather={state.weather} />;
}
