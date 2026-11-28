import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS } from '../chargingStation.ts';
import {
  buildMapDeepLink,
  buildUpdatedMapUrl,
  parseInitialMapUrlState,
} from '../urlState.ts';

describe('urlState', () => {
  it('returns default filters and undefined center/zoom for empty search', () => {
    expect(parseInitialMapUrlState('')).toEqual({
      center: undefined,
      zoom: undefined,
      filters: DEFAULT_FILTERS,
    });
  });

  it('parses valid Netherlands coordinates, zoom, and filter flags', () => {
    const state = parseInitialMapUrlState(
      '?lat=52.3676&lon=4.9041&z=13.8&available=1&fast=true&connector=ccs',
    );
    expect(state.center).toEqual([4.9041, 52.3676]);
    expect(state.zoom).toBe(13.8);
    expect(state.filters).toEqual({
      onlyAvailable: true,
      fastOnly: true,
      connectorType: 'CCS',
    });
  });

  it('defaults zoom to 14 when valid coordinates are provided without z', () => {
    const state = parseInitialMapUrlState('?lat=52.0907&lon=5.1214');
    expect(state.center).toEqual([5.1214, 52.0907]);
    expect(state.zoom).toBe(14);
  });

  it('ignores coordinates outside the Netherlands and clamps zoom bounds', () => {
    const outside = parseInitialMapUrlState('?lat=48.8566&lon=2.3522&z=99');
    expect(outside.center).toBeUndefined();
    expect(outside.zoom).toBe(18.5);

    const lowZoom = parseInitialMapUrlState('?lat=52.0907&lon=5.1214&z=1');
    expect(lowZoom.center).toEqual([5.1214, 52.0907]);
    expect(lowZoom.zoom).toBe(5.5);
  });

  it('handles NaN coordinates and builds clean deep-links', () => {
    const invalid = parseInitialMapUrlState('?lat=abc&lon=4.9&connector=ccs2');
    expect(invalid.center).toBeUndefined();
    expect(invalid.filters.connectorType).toBe('CCS');

    expect(
      buildMapDeepLink({
        lat: 52.3676,
        lon: 4.9041,
        zoom: 13.8,
        fastOnly: true,
        connectorType: 'TYPE2',
      }),
    ).toBe('/?lat=52.3676&lon=4.9041&z=13.8&fast=1&connector=type2');
  });

  it('updates coordinates, zoom, and filters while clearing disabled filters and keeping unrelated params', () => {
    const updated = buildUpdatedMapUrl(
      'https://laadpaal.io/?utm_source=test&available=1&fast=1&connector=ccs#map',
      {
        lat: 52.0907,
        lon: 5.1214,
        zoom: 14.24,
        onlyAvailable: false,
        fastOnly: true,
        connectorType: 'ALL',
      },
    );

    expect(updated).toBe(
      '/?utm_source=test&fast=1&lat=52.0907&lon=5.1214&z=14.2#map',
    );
  });

  it('parses and serializes stationId for shared charger links', () => {
    const parsed = parseInitialMapUrlState(
      '?lat=52.0907&lon=5.1214&z=16.0&station=NL-UT-123',
    );
    expect(parsed.stationId).toBe('NL-UT-123');

    const withStation = buildUpdatedMapUrl('https://laadpaal.io/', {
      lat: 52.0907,
      lon: 5.1214,
      zoom: 16,
      stationId: 'NL-UT-123',
    });
    expect(withStation).toBe(
      '/?lat=52.0907&lon=5.1214&z=16.0&station=NL-UT-123',
    );

    const cleared = buildUpdatedMapUrl(`https://laadpaal.io${withStation}`, {
      lat: 52.0907,
      lon: 5.1214,
      zoom: 16,
      stationId: null,
    });
    expect(cleared).toBe('/?lat=52.0907&lon=5.1214&z=16.0');
  });
});
