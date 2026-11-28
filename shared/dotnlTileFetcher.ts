import {
  type BBox,
  DOTNL_MAX_BBOX_AREA_DEG2,
  computeBboxArea,
  formatBbox,
} from './tileGrid.ts';

export const DOTNL_FEATURES_ENDPOINT =
  'https://dotnl.ndw.nu/api/rest/geojson/dynamic-road-status/charge-point-data/v1/features';

export const DEFAULT_MAX_PAGES_PER_TILE = 4;

export const DOTNL_REQUEST_HEADERS: Record<string, string> = {
  Accept: 'application/geo+json, application/json',
  'User-Agent': 'laadpaal.io/1.0 (+https://laadpaal.io)',
  Referer: 'https://laadpaal.io/',
};

export interface MergedTileResult {
  rawBody: string;
  totalCount: number;
  pageCount: number;
  truncated: boolean;
  fetchedAt: string;
}

export class DotnlUpstreamError extends Error {
  readonly status: number;
  readonly retryAfter: string | null;

  constructor(status: number, message: string, retryAfter: string | null = null) {
    super(message);
    this.name = 'DotnlUpstreamError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

interface RawFeature {
  id?: string;
  [key: string]: unknown;
}

interface RawFeatureCollection {
  type: 'FeatureCollection';
  features: RawFeature[];
}

/**
 * Extracts only the `cursor` query parameter from an RFC 8288 Link header with `rel="next"`.
 * NDW's Link header currently omits `/dynamic-road-status/charge-point-data/v1` from the path,
 * so we must never follow the raw Link URL directly—only extract its opaque cursor token.
 */
export function extractNextCursor(linkHeader: string | null): string | null {
  if (!linkHeader) return null;

  // Match `<url>; params` entries without splitting on commas inside `<...>` (e.g. bbox=lon,lat,lon,lat).
  const entryRegex = /<([^>]+)>\s*;([^<]*)/g;
  for (const match of linkHeader.matchAll(entryRegex)) {
    const [, urlStr, params] = match;
    if (!/(?:^|;\s*)rel\s*=\s*"?next"?(?:\s*[;,]|$)/i.test(params.trim())) {
      continue;
    }
    try {
      const parsed = new URL(urlStr, DOTNL_FEATURES_ENDPOINT);
      const cursor = parsed.searchParams.get('cursor');
      if (cursor) return cursor;
    } catch {
      continue;
    }
  }
  return null;
}

export interface FetchTileOptions {
  maxPages?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

/**
 * Fetches all charging point features for a bounding box from NDW DOT-NL.
 * - Fast path (<= 1,000 features / single page): returns the raw response text without JSON parsing.
 * - Multi-page path (> 1,000 features): paginates sequentially via `cursor` up to `maxPages`,
 *   deduplicates by `feature.id`, and returns a single merged GeoJSON FeatureCollection.
 */
export async function fetchMergedTileFromDotnl(
  bbox: BBox,
  options: FetchTileOptions = {},
): Promise<MergedTileResult> {
  const area = computeBboxArea(bbox);
  if (area <= 0 || area > DOTNL_MAX_BBOX_AREA_DEG2) {
    throw new DotnlUpstreamError(
      400,
      `Bounding box area (${area.toFixed(4)} deg²) exceeds DOT-NL limit of ${DOTNL_MAX_BBOX_AREA_DEG2} deg².`,
    );
  }

  const maxPages = options.maxPages ?? DEFAULT_MAX_PAGES_PER_TILE;
  const fetchFn = options.fetchImpl ?? fetch;
  const bboxParam = formatBbox(bbox);
  const fetchedAt = new Date().toISOString();

  const firstUrl = `${DOTNL_FEATURES_ENDPOINT}?bbox=${bboxParam}`;
  const firstRes = await fetchFn(firstUrl, {
    method: 'GET',
    headers: DOTNL_REQUEST_HEADERS,
    signal: options.signal,
  });

  if (!firstRes.ok) {
    throw new DotnlUpstreamError(
      firstRes.status,
      `DOT-NL upstream error (${firstRes.status})`,
      firstRes.headers.get('Retry-After'),
    );
  }

  const firstText = await firstRes.text();
  const totalCountHeader = Number.parseInt(firstRes.headers.get('X-Total-Count') ?? '', 10);
  const pageCountHeader = Number.parseInt(firstRes.headers.get('X-Page-Count') ?? '', 10);
  let nextCursor = extractNextCursor(firstRes.headers.get('Link'));

  // Fast path: 99%+ of z13 tiles fit in a single page — zero JSON parse overhead.
  if (!nextCursor) {
    const totalCount = Number.isFinite(totalCountHeader)
      ? totalCountHeader
      : Number.isFinite(pageCountHeader)
        ? pageCountHeader
        : 0;
    return {
      rawBody: firstText,
      totalCount,
      pageCount: 1,
      truncated: false,
      fetchedAt,
    };
  }

  // Paginated path (> 1,000 features in this tile).
  const firstData = JSON.parse(firstText) as RawFeatureCollection;
  const byId = new Map<string, RawFeature>();
  let anonymousIndex = 0;

  const addFeatures = (features: RawFeature[] | undefined) => {
    if (!Array.isArray(features)) return;
    for (const feature of features) {
      const key = typeof feature.id === 'string' && feature.id.length > 0
        ? feature.id
        : `__anon_${anonymousIndex++}`;
      byId.set(key, feature);
    }
  };

  addFeatures(firstData.features);
  let pagesFetched = 1;

  while (nextCursor && pagesFetched < maxPages) {
    const pageUrl = `${DOTNL_FEATURES_ENDPOINT}?bbox=${bboxParam}&cursor=${encodeURIComponent(nextCursor)}`;
    const pageRes = await fetchFn(pageUrl, {
      method: 'GET',
      headers: DOTNL_REQUEST_HEADERS,
      signal: options.signal,
    });

    if (!pageRes.ok) {
      throw new DotnlUpstreamError(
        pageRes.status,
        `DOT-NL upstream error on page ${pagesFetched + 1} (${pageRes.status})`,
        pageRes.headers.get('Retry-After'),
      );
    }

    const pageData = (await pageRes.json()) as RawFeatureCollection;
    addFeatures(pageData.features);
    pagesFetched += 1;
    nextCursor = extractNextCursor(pageRes.headers.get('Link'));
  }

  const merged: RawFeatureCollection = {
    type: 'FeatureCollection',
    features: Array.from(byId.values()),
  };

  return {
    rawBody: JSON.stringify(merged),
    totalCount: Number.isFinite(totalCountHeader) ? totalCountHeader : merged.features.length,
    pageCount: pagesFetched,
    truncated: Boolean(nextCursor),
    fetchedAt,
  };
}
