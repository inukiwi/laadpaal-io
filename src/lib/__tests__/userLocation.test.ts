import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_ACCURACY_CIRCLE_METERS,
  USER_LOCATION_STORAGE_KEY,
  buildAccuracyCirclePolygon,
  buildUserLocationGeoJson,
  calculateDistanceMeters,
  formatGeolocationErrorNl,
  loadShowLocationPreference,
  saveShowLocationPreference,
} from '../userLocation.ts';

describe('userLocation helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults show-location preference to true and persists on/off states', () => {
    expect(loadShowLocationPreference()).toBe(true);

    saveShowLocationPreference(false);
    expect(window.localStorage.getItem(USER_LOCATION_STORAGE_KEY)).toBe('off');
    expect(loadShowLocationPreference()).toBe(false);

    window.localStorage.setItem(USER_LOCATION_STORAGE_KEY, 'false');
    expect(loadShowLocationPreference()).toBe(false);

    saveShowLocationPreference(true);
    expect(window.localStorage.getItem(USER_LOCATION_STORAGE_KEY)).toBe('on');
    expect(loadShowLocationPreference()).toBe(true);
  });

  it('falls back safely when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(loadShowLocationPreference()).toBe(true);
    expect(() => saveShowLocationPreference(false)).not.toThrow();
  });

  it('calculates haversine distances accurately', () => {
    expect(calculateDistanceMeters(52.37, 4.9, 52.37, 4.9)).toBe(0);

    const oneDegLat = calculateDistanceMeters(52, 5, 53, 5);
    expect(oneDegLat).toBeGreaterThan(110_000);
    expect(oneDegLat).toBeLessThan(112_000);
  });

  it('builds a closed accuracy circle polygon with matching radius and clamps huge values', () => {
    const centerLat = 52.3676;
    const centerLon = 4.9041;
    const radius = 250;
    const polygon = buildAccuracyCirclePolygon(centerLon, centerLat, radius, 64);

    expect(polygon.type).toBe('Polygon');
    expect(polygon.coordinates).toHaveLength(1);

    const ring = polygon.coordinates[0];
    expect(ring).toHaveLength(65);
    expect(ring[0]).toEqual(ring[ring.length - 1]);

    for (const [lon, lat] of ring) {
      const dist = calculateDistanceMeters(centerLat, centerLon, lat, lon);
      expect(dist).toBeGreaterThan(radius * 0.99);
      expect(dist).toBeLessThan(radius * 1.01);
    }

    const clamped = buildAccuracyCirclePolygon(
      centerLon,
      centerLat,
      MAX_ACCURACY_CIRCLE_METERS * 3,
      32,
    );
    const [clampedLon, clampedLat] = clamped.coordinates[0][0];
    const clampedDist = calculateDistanceMeters(
      centerLat,
      centerLon,
      clampedLat,
      clampedLon,
    );
    expect(clampedDist).toBeGreaterThan(MAX_ACCURACY_CIRCLE_METERS * 0.99);
    expect(clampedDist).toBeLessThan(MAX_ACCURACY_CIRCLE_METERS * 1.01);
  });

  it('builds GeoJSON for null, point-only, and point-with-accuracy fixes', () => {
    expect(buildUserLocationGeoJson(null).features).toEqual([]);

    const noAccuracy = buildUserLocationGeoJson({
      lat: 52.0907,
      lon: 5.1214,
      accuracy: null,
    });
    expect(noAccuracy.features).toHaveLength(1);
    expect(noAccuracy.features[0].geometry).toEqual({
      type: 'Point',
      coordinates: [5.1214, 52.0907],
    });

    const zeroAccuracy = buildUserLocationGeoJson({
      lat: 52.0907,
      lon: 5.1214,
      accuracy: 0,
    });
    expect(zeroAccuracy.features).toHaveLength(1);

    const withAccuracy = buildUserLocationGeoJson({
      lat: 52.0907,
      lon: 5.1214,
      accuracy: 35,
    });
    expect(withAccuracy.features).toHaveLength(2);
    expect(withAccuracy.features[0].geometry.type).toBe('Polygon');
    expect(withAccuracy.features[1].geometry).toEqual({
      type: 'Point',
      coordinates: [5.1214, 52.0907],
    });
  });

  it('formats geolocation error codes in Dutch', () => {
    expect(formatGeolocationErrorNl(1)).toBe(
      'Locatietoegang is geweigerd. Sta locatie toe in je browserinstellingen.',
    );
    expect(formatGeolocationErrorNl(2)).toBe(
      'Kon je huidige locatie niet ophalen.',
    );
    expect(formatGeolocationErrorNl(3)).toBe(
      'Het ophalen van je locatie duurde te lang. Probeer het opnieuw.',
    );
  });
});
