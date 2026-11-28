import { NL_BBOX, NL_ENVELOPE_RING } from '../../shared/nlBoundary.ts';

const TILE_SIZE = 512;
const MAX_MERCATOR_LAT = 85.051129;

export const NL_DEFAULT_CENTER: [number, number] = [5.2913, 52.1326];
export const NL_DEFAULT_ZOOM = 7.2;
export const NL_MAX_ZOOM = 18.5;

/**
 * Tight padded bounding box around the European Netherlands used for viewport-edge
 * clamping so border towns (Vaals, Cadzand, Bad Nieuweschans, Schiermonnikoog)
 * remain comfortably inspectable while preventing panning into neighboring countries.
 */
export const NL_VIEWPORT_BOUNDS = {
  minLon: 3.2,
  maxLon: 7.35,
  minLat: 50.68,
  maxLat: 53.62,
} as const;

export function mercatorXFromLng(lng: number): number {
  return (180 + lng) / 360;
}

export function lngFromMercatorX(x: number): number {
  return x * 360 - 180;
}

export function mercatorYFromLat(lat: number): number {
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
  const sin = Math.sin((clampedLat * Math.PI) / 180);
  return 0.5 - (0.25 * Math.log((1 + sin) / (1 - sin))) / Math.PI;
}

export function latFromMercatorY(y: number): number {
  const y2 = 180 - y * 360;
  return (360 / Math.PI) * Math.atan(Math.exp((y2 * Math.PI) / 180)) - 90;
}

const NL_BBOX_WORLD_WIDTH =
  mercatorXFromLng(NL_BBOX.maxLon) - mercatorXFromLng(NL_BBOX.minLon);
const NL_BBOX_WORLD_HEIGHT =
  mercatorYFromLat(NL_BBOX.minLat) - mercatorYFromLat(NL_BBOX.maxLat);

const VIEWPORT_MIN_X = mercatorXFromLng(NL_VIEWPORT_BOUNDS.minLon);
const VIEWPORT_MAX_X = mercatorXFromLng(NL_VIEWPORT_BOUNDS.maxLon);
const VIEWPORT_MIN_Y = mercatorYFromLat(NL_VIEWPORT_BOUNDS.maxLat);
const VIEWPORT_MAX_Y = mercatorYFromLat(NL_VIEWPORT_BOUNDS.minLat);
const VIEWPORT_CENTER_X = (VIEWPORT_MIN_X + VIEWPORT_MAX_X) / 2;
const VIEWPORT_CENTER_Y = (VIEWPORT_MIN_Y + VIEWPORT_MAX_Y) / 2;

const NL_ENVELOPE_MERCATOR: ReadonlyArray<readonly [number, number]> =
  NL_ENVELOPE_RING.map(([lon, lat]) => [
    mercatorXFromLng(lon),
    mercatorYFromLat(lat),
  ]);

function isPointInMercatorRing(
  x: number,
  y: number,
  ring: ReadonlyArray<readonly [number, number]>,
): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function clampMercatorPointToNlEnvelope(
  x: number,
  y: number,
): [number, number] {
  if (isPointInMercatorRing(x, y, NL_ENVELOPE_MERCATOR)) {
    return [x, y];
  }

  let bestX = x;
  let bestY = y;
  let bestDistSq = Number.POSITIVE_INFINITY;

  const ring = NL_ENVELOPE_MERCATOR;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0];
    const ay = ring[j][1];
    const bx = ring[i][0];
    const by = ring[i][1];
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) continue;

    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lenSq));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const distSq = (x - cx) * (x - cx) + (y - cy) * (y - cy);
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestX = cx;
      bestY = cy;
    }
  }

  // Keep exact idempotence if the point already sits on the boundary within float precision
  if (bestDistSq < 1e-18) {
    return [x, y];
  }

  return [bestX, bestY];
}

/**
 * Computes the minimum zoom level that fits the entire Netherlands comfortably inside
 * the given viewport dimensions (accounting for top search and bottom status overlays),
 * preventing users from zooming out to Europe or the rest of the world.
 */
export function computeNlMinZoom(
  viewportWidth: number,
  viewportHeight: number,
): number {
  if (
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return 6.8;
  }

  const availWidth = Math.max(viewportWidth - 48, viewportWidth * 0.85);
  const availHeight = Math.max(viewportHeight - 140, viewportHeight * 0.8);

  const zoomX = Math.log2(availWidth / (TILE_SIZE * NL_BBOX_WORLD_WIDTH));
  const zoomY = Math.log2(availHeight / (TILE_SIZE * NL_BBOX_WORLD_HEIGHT));

  return Math.max(5.5, Math.min(10.0, Math.min(zoomX, zoomY)));
}

/**
 * Constrains any MapLibre camera `(lng, lat, zoom)` so the user can never pan or zoom
 * away from the Netherlands:
 * 1. Zoom is clamped to `[computeNlMinZoom(w, h), NL_MAX_ZOOM]`.
 * 2. Camera center is clamped to the Netherlands envelope polygon (mainland + Wadden Sea + Wadden Islands).
 * 3. Along any axis where the entire Netherlands fits inside the viewport, the map stays
 *    centered on the Netherlands; otherwise viewport edges stay inside `NL_VIEWPORT_BOUNDS`.
 */
export function constrainNetherlandsCamera(
  lng: number,
  lat: number,
  zoom: number,
  viewportWidth: number,
  viewportHeight: number,
): { lng: number; lat: number; zoom: number } {
  const minZoom = computeNlMinZoom(viewportWidth, viewportHeight);
  const clampedZoom = Number.isFinite(zoom)
    ? Math.max(minZoom, Math.min(NL_MAX_ZOOM, zoom))
    : Math.max(minZoom, NL_DEFAULT_ZOOM);

  let safeLng = Number.isFinite(lng) ? lng : NL_DEFAULT_CENTER[0];
  if (safeLng < -180 || safeLng > 180) {
    safeLng = ((((safeLng + 180) % 360) + 360) % 360) - 180;
  }
  const safeLat = Number.isFinite(lat) ? lat : NL_DEFAULT_CENTER[1];

  let [x, y] = clampMercatorPointToNlEnvelope(
    mercatorXFromLng(safeLng),
    mercatorYFromLat(safeLat),
  );

  if (
    Number.isFinite(viewportWidth) &&
    Number.isFinite(viewportHeight) &&
    viewportWidth > 0 &&
    viewportHeight > 0
  ) {
    const worldSize = TILE_SIZE * Math.pow(2, clampedZoom);
    const halfW = viewportWidth / 2 / worldSize;
    const halfH = viewportHeight / 2 / worldSize;

    const minAllowedX = VIEWPORT_MIN_X + halfW;
    const maxAllowedX = VIEWPORT_MAX_X - halfW;
    if (minAllowedX >= maxAllowedX) {
      x = VIEWPORT_CENTER_X;
    } else {
      x = Math.max(minAllowedX, Math.min(maxAllowedX, x));
    }

    const minAllowedY = VIEWPORT_MIN_Y + halfH;
    const maxAllowedY = VIEWPORT_MAX_Y - halfH;
    if (minAllowedY >= maxAllowedY) {
      y = VIEWPORT_CENTER_Y;
    } else {
      y = Math.max(minAllowedY, Math.min(maxAllowedY, y));
    }
  }

  return {
    lng: lngFromMercatorX(x),
    lat: latFromMercatorY(y),
    zoom: clampedZoom,
  };
}
