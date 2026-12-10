import { z } from 'zod';
import {
  RAINFALL_CRITICAL_MM_HR,
  WEATHER_FETCH_TIMEOUT_MS,
  WEATHER_REVALIDATE_SECONDS,
  WIND_HIGH_KMH,
} from '@/config/constants';
import { INITIAL_WEATHER_FIXTURE, scoreToRiskLevel } from '@/domain/seedData';
import type { DistrictWeather } from '@/domain/types';

const OpenMeteoResponseSchema = z.object({
  current: z.object({
    rain: z.number().min(0).max(500).optional(),
    precipitation: z.number().min(0).max(500).optional(),
    wind_speed_10m: z.number().min(0).max(300).optional(),
  }),
});

export type FetchLike = typeof fetch;

/**
 * Fetches live monsoon weather from Open-Meteo (no API key required) for each district,
 * falling back gracefully to the bundled offline fixture when offline or on error.
 */
export async function fetchTelanganaWeather(
  fetchImpl: FetchLike = fetch,
  fallbackWeather: readonly DistrictWeather[] = INITIAL_WEATHER_FIXTURE,
): Promise<readonly DistrictWeather[]> {
  if (process.env.OFFLINE_WEATHER_ONLY === 'true' || process.env.NODE_ENV === 'test') {
    return fallbackWeather;
  }

  const results = await Promise.all(
    fallbackWeather.map(async (district): Promise<DistrictWeather> => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), WEATHER_FETCH_TIMEOUT_MS);
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${district.coordinates.lat}` +
          `&longitude=${district.coordinates.lng}&current=precipitation,rain,wind_speed_10m`;

        const res = await fetchImpl(url, {
          signal: controller.signal,
          next: { revalidate: WEATHER_REVALIDATE_SECONDS },
        });
        clearTimeout(timer);

        if (!res.ok) return district;
        const json: unknown = await res.json();
        const parsed = OpenMeteoResponseSchema.safeParse(json);
        if (!parsed.success) return district;

        const rain = parsed.data.current.rain ?? parsed.data.current.precipitation ?? district.rainfallMmPerHr;
        const wind = parsed.data.current.wind_speed_10m ?? district.windSpeedKmh;
        const rainScore = Math.min(55, (rain / RAINFALL_CRITICAL_MM_HR) * 55);
        const waterScore = Math.min(35, (district.waterLevelCm / 220) * 35);
        const windScore = wind >= WIND_HIGH_KMH ? 10 : (wind / WIND_HIGH_KMH) * 10;
        const riskScore = Math.min(100, Math.round(rainScore + waterScore + windScore));

        return {
          ...district,
          rainfallMmPerHr: Math.round(rain * 10) / 10,
          windSpeedKmh: Math.round(wind * 10) / 10,
          riskScore,
          riskLevel: scoreToRiskLevel(riskScore),
          source: 'open-meteo',
          updatedAt: new Date().toISOString(),
        };
      } catch {
        return district;
      }
    }),
  );

  return results;
}
