export type UserLocationMode = 'off' | 'locating' | 'active' | 'following';

export interface UserLocationFix {
  lat: number;
  lon: number;
  accuracy: number | null;
}

export const USER_LOCATION_STORAGE_KEY = 'laadpaal-io-show-location';
export const MAX_ACCURACY_CIRCLE_METERS = 50_000;
export const FOLLOW_MIN_MOVE_METERS = 8;

const EARTH_RADIUS_METERS = 6_371_008.8;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

/**
 * Loads the persisted preference for showing the user's location on the map.
 * Defaults to `true` unless explicitly stored as `'off'` or `'false'`.
 */
export function loadShowLocationPreference(): boolean {
  try {
    const saved = window.localStorage.getItem(USER_LOCATION_STORAGE_KEY);
    if (saved === 'off' || saved === 'false') {
      return false;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return true;
}

/**
 * Persists the user's location visibility preference to `localStorage`.
 */
export function saveShowLocationPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(
      USER_LOCATION_STORAGE_KEY,
      enabled ? 'on' : 'off',
    );
  } catch {
    // Ignore storage access restrictions
  }
}

/**
 * Computes the great-circle distance in meters between two WGS84 coordinates.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const deltaPhi = (lat2 - lat1) * DEG_TO_RAD;
  const deltaLambda = (lon2 - lon1) * DEG_TO_RAD;

  const sinHalfLat = Math.sin(deltaPhi / 2);
  const sinHalfLon = Math.sin(deltaLambda / 2);

  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(phi1) * Math.cos(phi2) * sinHalfLon * sinHalfLon;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  return EARTH_RADIUS_METERS * c;
}

/**
 * Builds a closed GeoJSON Polygon approximating a geodesic circle of `radiusMeters`
 * around `[lon, lat]`, clamped to `MAX_ACCURACY_CIRCLE_METERS`.
 */
export function buildAccuracyCirclePolygon(
  lon: number,
  lat: number,
  radiusMeters: number,
  steps = 64,
): GeoJSON.Polygon {
  const clampedRadius = Math.max(
    0,
    Math.min(radiusMeters, MAX_ACCURACY_CIRCLE_METERS),
  );
  const angularDistance = clampedRadius / EARTH_RADIUS_METERS;
  const latRad = lat * DEG_TO_RAD;
  const lonRad = lon * DEG_TO_RAD;
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinDist = Math.sin(angularDistance);
  const cosDist = Math.cos(angularDistance);

  const ring: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const bearing = (2 * Math.PI * i) / steps;
    const destLatRad = Math.asin(
      sinLat * cosDist + cosLat * sinDist * Math.cos(bearing),
    );
    const destLonRad =
      lonRad +
      Math.atan2(
        Math.sin(bearing) * sinDist * cosLat,
        cosDist - sinLat * Math.sin(destLatRad),
      );
    ring.push([destLonRad * RAD_TO_DEG, destLatRad * RAD_TO_DEG]);
  }
  if (ring.length > 0) {
    ring.push([ring[0][0], ring[0][1]]);
  }

  return {
    type: 'Polygon',
    coordinates: [ring],
  };
}

/**
 * Converts a `UserLocationFix` into a GeoJSON FeatureCollection containing an optional
 * GPS accuracy Polygon and a center Point feature.
 */
export function buildUserLocationGeoJson(
  location: UserLocationFix | null,
): GeoJSON.FeatureCollection {
  if (!location) return EMPTY_FC;

  const features: GeoJSON.Feature[] = [];
  if (
    location.accuracy !== null &&
    Number.isFinite(location.accuracy) &&
    location.accuracy > 0
  ) {
    features.push({
      type: 'Feature',
      geometry: buildAccuracyCirclePolygon(
        location.lon,
        location.lat,
        location.accuracy,
      ),
      properties: {},
    });
  }

  features.push({
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [location.lon, location.lat],
    },
    properties: {},
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Formats a GeolocationPositionError code into a concise Dutch user notification.
 */
export function formatGeolocationErrorNl(code: number): string {
  switch (code) {
    case 1:
      return 'Locatietoegang is geweigerd. Sta locatie toe in je browserinstellingen.';
    case 3:
      return 'Het ophalen van je locatie duurde te lang. Probeer het opnieuw.';
    default:
      return 'Kon je huidige locatie niet ophalen.';
  }
}
