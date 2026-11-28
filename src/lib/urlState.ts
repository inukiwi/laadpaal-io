import { isPointInNetherlandsEnvelope } from '../../shared/nlBoundary.ts';
import type { ConnectorFilter, FilterState } from '../types/charging.ts';
import { DEFAULT_FILTERS } from './chargingStation.ts';
import { NL_MAX_ZOOM } from './nlMapBounds.ts';

export interface InitialMapUrlState {
  center?: [number, number];
  zoom?: number;
  filters: FilterState;
  stationId?: string;
}

const MIN_URL_ZOOM = 5.5;
const DEFAULT_DEEPLINK_ZOOM = 14;

function parseBooleanFlag(value: string | null): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === '1' || normalized === 'true' || normalized === 'ja';
}

function parseConnectorParam(value: string | null): ConnectorFilter {
  if (!value) return 'ALL';
  switch (value.trim().toLowerCase()) {
    case 'type2':
    case 't2':
      return 'TYPE2';
    case 'ccs':
    case 'ccs2':
      return 'CCS';
    case 'chademo':
      return 'CHADEMO';
    default:
      return 'ALL';
  }
}

/**
 * Parses optional map center, zoom, and filter state from `window.location.search`.
 * Coordinates outside the Netherlands envelope are ignored so invalid links fall back safely.
 */
export function parseInitialMapUrlState(search: string): InitialMapUrlState {
  const params = new URLSearchParams(search);

  const filters: FilterState = {
    onlyAvailable: parseBooleanFlag(params.get('available')),
    fastOnly: parseBooleanFlag(params.get('fast')),
    connectorType: parseConnectorParam(params.get('connector')),
  };

  const latRaw = params.get('lat');
  const lonRaw = params.get('lon');
  const zRaw = params.get('z');

  let center: [number, number] | undefined;
  if (latRaw !== null && lonRaw !== null && latRaw.trim() !== '' && lonRaw.trim() !== '') {
    const lat = Number(latRaw);
    const lon = Number(lonRaw);
    if (Number.isFinite(lat) && Number.isFinite(lon) && isPointInNetherlandsEnvelope(lon, lat)) {
      center = [lon, lat];
    }
  }

  let zoom: number | undefined;
  if (zRaw !== null && zRaw.trim() !== '') {
    const parsedZ = Number(zRaw);
    if (Number.isFinite(parsedZ)) {
      zoom = Math.max(MIN_URL_ZOOM, Math.min(NL_MAX_ZOOM, parsedZ));
    }
  }

  if (center && zoom === undefined) {
    zoom = DEFAULT_DEEPLINK_ZOOM;
  }

  const stationRaw = params.get('station')?.trim();
  const stationId = stationRaw ? stationRaw : undefined;

  return {
    center,
    zoom,
    filters:
      !filters.onlyAvailable &&
      !filters.fastOnly &&
      filters.connectorType === 'ALL'
        ? DEFAULT_FILTERS
        : filters,
    stationId,
  };
}

export interface BuildMapDeepLinkOptions {
  lat: number;
  lon: number;
  zoom?: number;
  onlyAvailable?: boolean;
  fastOnly?: boolean;
  connectorType?: ConnectorFilter;
  stationId?: string | null;
}

function applyMapDeepLinkParams(
  params: URLSearchParams,
  options: BuildMapDeepLinkOptions,
): void {
  params.set('lat', options.lat.toFixed(4));
  params.set('lon', options.lon.toFixed(4));
  if (options.zoom !== undefined && Number.isFinite(options.zoom)) {
    params.set('z', options.zoom.toFixed(1));
  } else {
    params.delete('z');
  }
  if (options.onlyAvailable) {
    params.set('available', '1');
  } else {
    params.delete('available');
  }
  if (options.fastOnly) {
    params.set('fast', '1');
  } else {
    params.delete('fast');
  }
  if (options.connectorType && options.connectorType !== 'ALL') {
    params.set('connector', options.connectorType.toLowerCase());
  } else {
    params.delete('connector');
  }
  if (options.stationId) {
    params.set('station', options.stationId);
  } else {
    params.delete('station');
  }
}

/**
 * Builds a relative deep-link URL (`/?lat=...&lon=...&z=...`) for opening the live map
 * directly on a city, station, or filtered view.
 */
export function buildMapDeepLink(options: BuildMapDeepLinkOptions): string {
  const params = new URLSearchParams();
  applyMapDeepLinkParams(params, options);
  return `/?${params.toString()}`;
}

/**
 * Returns an updated relative URL (`pathname + search + hash`) with the latest map
 * coordinates, zoom level, and active filters while preserving unrelated params and hash.
 */
export function buildUpdatedMapUrl(
  currentHref: string,
  options: BuildMapDeepLinkOptions,
): string {
  const url = new URL(currentHref);
  applyMapDeepLinkParams(url.searchParams, options);
  return `${url.pathname}${url.search}${url.hash}`;
}
