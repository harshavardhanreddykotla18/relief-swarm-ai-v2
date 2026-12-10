import {
  RAINFALL_CRITICAL_MM_HR,
  RAINFALL_HIGH_MM_HR,
  RISK_HIGH_MAX,
  WIND_HIGH_KMH,
} from '@/config/constants';
import type { SeededRng } from '@/domain/rng';
import { scoreToRiskLevel } from '@/domain/seedData';
import type { DistrictWeather } from '@/domain/types';
import type { SwarmMessageBus } from './bus';

export interface WeatherSentinelOutput {
  readonly updatedWeather: readonly DistrictWeather[];
  readonly highRiskDistrictIds: readonly string[];
  readonly alerts: readonly string[];
}

/**
 * Pure computation of district flood risk and weather evolution under a seeded RNG.
 * Optionally injects a monsoon spike for a target district.
 */
export function evaluateWeatherConditions(params: {
  weather: readonly DistrictWeather[];
  rng: SeededRng;
  timestamp: string;
  spikeDistrictId?: string;
}): WeatherSentinelOutput {
  const highRiskDistrictIds: string[] = [];
  const alerts: string[] = [];

  const updatedWeather = params.weather.map((district) => {
    const isSpiked = params.spikeDistrictId === district.districtId;
    const rainDelta = isSpiked ? 28 : params.rng.nextRange(-3.5, 4.5);
    const windDelta = isSpiked ? 14 : params.rng.nextRange(-2, 3);
    const rainfallMmPerHr = Math.max(0, Math.round((district.rainfallMmPerHr + rainDelta) * 10) / 10);
    const windSpeedKmh = Math.max(5, Math.round((district.windSpeedKmh + windDelta) * 10) / 10);
    const waterLevelCm = Math.max(20, Math.round(district.waterLevelCm + rainDelta * 1.4));

    const rainScore = Math.min(55, (rainfallMmPerHr / RAINFALL_CRITICAL_MM_HR) * 55);
    const waterScore = Math.min(35, (waterLevelCm / 220) * 35);
    const windScore = windSpeedKmh >= WIND_HIGH_KMH ? 10 : (windSpeedKmh / WIND_HIGH_KMH) * 10;
    const riskScore = Math.min(100, Math.round(rainScore + waterScore + windScore));
    const riskLevel = scoreToRiskLevel(riskScore);

    let alertMessage = district.alertMessage;
    if (riskScore > RISK_HIGH_MAX || rainfallMmPerHr >= RAINFALL_CRITICAL_MM_HR) {
      alertMessage = `CRITICAL: ${district.districtName} rainfall ${rainfallMmPerHr} mm/hr; low-lying roads flooded.`;
      alerts.push(alertMessage);
      highRiskDistrictIds.push(district.districtId);
    } else if (rainfallMmPerHr >= RAINFALL_HIGH_MM_HR || riskScore >= 65) {
      alertMessage = `HIGH RISK: ${district.districtName} experiencing heavy monsoon surge (${rainfallMmPerHr} mm/hr).`;
      alerts.push(alertMessage);
      highRiskDistrictIds.push(district.districtId);
    }

    return {
      ...district,
      rainfallMmPerHr,
      windSpeedKmh,
      waterLevelCm,
      riskScore,
      riskLevel,
      alertMessage,
      updatedAt: params.timestamp,
    };
  });

  return { updatedWeather, highRiskDistrictIds, alerts };
}

/**
 * Thin wrapper that executes WeatherSentinel logic and publishes results on the SwarmMessageBus.
 */
export function runWeatherSentinelAgent(params: {
  bus: SwarmMessageBus;
  tick: number;
  weather: readonly DistrictWeather[];
  rng: SeededRng;
  timestamp: string;
  spikeDistrictId?: string;
}): WeatherSentinelOutput {
  const result = evaluateWeatherConditions(params);

  params.bus.publish({
    id: `msg-ws-${params.tick}`,
    tick: params.tick,
    from: 'weatherSentinel',
    to: 'broadcast',
    topic: 'WEATHER_ALERT',
    payload: {
      highRiskDistrictIds: result.highRiskDistrictIds,
      alertCount: result.alerts.length,
    },
    timestamp: params.timestamp,
  });

  params.bus.recordDecision({
    tick: params.tick,
    agent: 'weatherSentinel',
    inputs: {
      districtCount: params.weather.length,
      spikeDistrictId: params.spikeDistrictId ?? null,
    },
    decision: `Flagged ${result.highRiskDistrictIds.length} high/critical risk districts`,
    rationale:
      result.alerts[0] ?? 'All monitored Telangana districts within manageable monsoon thresholds.',
    timestamp: params.timestamp,
  });

  return result;
}
