import { describe, expect, it } from 'vitest';
import {
  CLUSTER_MAX_ZOOM,
  CLUSTER_MIN_ZOOM,
  LIVE_MIN_ZOOM,
  type RawFeatureCollection,
  buildCityStatsFromClusterTuples,
  buildClusterDatasets,
} from '../build-clusters.ts';

describe('buildClusterDatasets', () => {
  it('conserves total locations and connectors across all precomputed zoom levels', () => {
    const fixture: RawFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'u1',
          geometry: { type: 'Point', coordinates: [5.121, 52.091] },
          properties: {
            availabilities: [{ total: 2, power_max: 11040, power_type: 'AC3' }],
          },
        },
        {
          type: 'Feature',
          id: 'u2',
          geometry: { type: 'Point', coordinates: [5.122, 52.092] },
          properties: {
            availabilities: [{ total: 4, power_max: 175000, power_type: 'DC' }],
          },
        },
        {
          type: 'Feature',
          id: 'a1',
          geometry: { type: 'Point', coordinates: [4.895, 52.370] },
          properties: {
            availabilities: [{ total: 6, power_max: 22000, power_type: 'AC3' }],
          },
        },
      ],
    };

    const { meta, byZoom } = buildClusterDatasets(fixture, {
      generatedAt: '2026-11-28T10:00:00Z',
    });

    expect(meta.totalLocations).toBe(3);
    expect(meta.totalConnectors).toBe(12);
    expect(meta.fastDcLocations).toBe(1);
    expect(meta.liveMinZoom).toBe(LIVE_MIN_ZOOM);

    for (let z = CLUSTER_MIN_ZOOM; z <= CLUSTER_MAX_ZOOM; z++) {
      const tuples = byZoom[z];
      expect(tuples.length).toBeGreaterThan(0);

      const sumLocations = tuples.reduce((acc, t) => acc + t[2], 0);
      const sumConnectors = tuples.reduce((acc, t) => acc + t[3], 0);
      const sumFastDc = tuples.reduce((acc, t) => acc + t[4], 0);

      expect(sumLocations).toBe(3);
      expect(sumConnectors).toBe(12);
      expect(sumFastDc).toBe(1);

      for (const tuple of tuples) {
        expect(tuple[5]).toBeLessThanOrEqual(LIVE_MIN_ZOOM);
      }
    }
  });

  it('aggregates per-city counts without street-name false positives', () => {
    const fixture: RawFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'ams-1',
          geometry: { type: 'Point', coordinates: [4.9041, 52.3676] },
          properties: {
            address: 'Damrak 1, 1012 LG Amsterdam',
            availabilities: [
              { total: 2, power_max: 22000, connector_type: 'IEC_62196_T2' },
            ],
          },
        },
        {
          type: 'Feature',
          id: 'arn-street-trap',
          geometry: { type: 'Point', coordinates: [5.8987, 51.9851] },
          properties: {
            address: 'Amsterdamseweg 14, 6814 CA Arnhem',
            availabilities: [
              { total: 4, power_max: 150000, connector_type: 'IEC_62196_T2_COMBO' },
            ],
          },
        },
      ],
    };

    const { cityStats } = buildClusterDatasets(fixture, {
      generatedAt: '2026-11-28T10:00:00Z',
    });

    expect(cityStats.cities.amsterdam.totalLocations).toBe(1);
    expect(cityStats.cities.amsterdam.totalConnectors).toBe(2);
    expect(cityStats.cities.amsterdam.type2Locations).toBe(1);

    expect(cityStats.cities.arnhem.totalLocations).toBe(1);
    expect(cityStats.cities.arnhem.totalConnectors).toBe(4);
    expect(cityStats.cities.arnhem.fastDcLocations).toBe(1);
    expect(cityStats.cities.arnhem.ccsLocations).toBe(1);
    expect(cityStats.cities.arnhem.maxPowerKw).toBe(150);

    const fallbackStats = buildCityStatsFromClusterTuples(
      [[4.9041, 52.3676, 12, 24, 3, 14]],
      '2026-11-28T10:00:00Z',
    );
    expect(fallbackStats.cities.amsterdam.totalLocations).toBe(12);
    expect(fallbackStats.cities.amsterdam.totalConnectors).toBe(24);
    expect(fallbackStats.cities.amsterdam.fastDcLocations).toBe(3);
  });
});
