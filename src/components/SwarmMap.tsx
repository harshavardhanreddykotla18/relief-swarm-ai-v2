'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ReliefCamp, RoadNode, SafeRoute, Vehicle, Warehouse } from '@/domain/types';

interface SwarmMapProps {
  readonly warehouses?: readonly Warehouse[];
  readonly camps?: readonly ReliefCamp[];
  readonly vehicles?: readonly Vehicle[];
  readonly roadNodes?: readonly RoadNode[];
  readonly highlightRoute?: SafeRoute | null;
  readonly comparisonRoute?: SafeRoute | null;
  readonly ariaLabel: string;
}

/**
 * Interactive Leaflet map (no API key required; OpenStreetMap tiles)
 * showing Telangana warehouses, relief camps, live vehicles, and safe vs. risky routes.
 */
export function SwarmMap({
  warehouses = [],
  camps = [],
  vehicles = [],
  roadNodes = [],
  highlightRoute = null,
  comparisonRoute = null,
  ariaLabel,
}: SwarmMapProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [17.42, 78.85],
      zoom: 8,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const nodeMap = new Map(roadNodes.map((n) => [n.id, n]));

    if (comparisonRoute && comparisonRoute.pathNodeIds.length > 1) {
      const coords = comparisonRoute.pathNodeIds
        .map((id) => nodeMap.get(id)?.coordinates)
        .filter((c): c is { lat: number; lng: number } => Boolean(c))
        .map((c): [number, number] => [c.lat, c.lng]);
      if (coords.length > 1) {
        L.polyline(coords, {
          color: '#FB7185',
          weight: 4,
          dashArray: '8 6',
          opacity: 0.85,
        }).addTo(group);
      }
    }

    if (highlightRoute && highlightRoute.pathNodeIds.length > 1) {
      const coords = highlightRoute.pathNodeIds
        .map((id) => nodeMap.get(id)?.coordinates)
        .filter((c): c is { lat: number; lng: number } => Boolean(c))
        .map((c): [number, number] => [c.lat, c.lng]);
      if (coords.length > 1) {
        L.polyline(coords, {
          color: '#14B8A6',
          weight: 5,
          opacity: 0.95,
        }).addTo(group);
      }
    }

    for (const wh of warehouses) {
      L.circleMarker([wh.coordinates.lat, wh.coordinates.lng], {
        radius: 8,
        color: '#14B8A6',
        fillColor: '#14B8A6',
        fillOpacity: 0.85,
      })
        .bindPopup(`<strong>Warehouse:</strong> ${wh.name}`)
        .addTo(group);
    }

    for (const camp of camps) {
      L.circleMarker([camp.coordinates.lat, camp.coordinates.lng], {
        radius: 8,
        color: '#FB7185',
        fillColor: '#FB7185',
        fillOpacity: 0.85,
      })
        .bindPopup(`<strong>Camp:</strong> ${camp.name} (${camp.population} people)`)
        .addTo(group);
    }

    for (const veh of vehicles) {
      L.circleMarker([veh.coordinates.lat, veh.coordinates.lng], {
        radius: 6,
        color: '#FBBF24',
        fillColor: '#FBBF24',
        fillOpacity: 0.95,
      })
        .bindPopup(`<strong>${veh.callsign}</strong> (${veh.status}, fuel ${veh.fuelPct}%)`)
        .addTo(group);
    }
  }, [warehouses, camps, vehicles, roadNodes, highlightRoute, comparisonRoute]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className="h-[360px] w-full rounded-2xl border border-border-subtle bg-bg-elevated"
    />
  );
}
