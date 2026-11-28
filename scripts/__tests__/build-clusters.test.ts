import { describe, expect, it } from 'vitest';
import {
  CLUSTER_MAX_ZOOM,
  CLUSTER_MIN_ZOOM,
  LIVE_MIN_ZOOM,
  type RawFeatureCollection,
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
});
