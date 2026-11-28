import {
  type BBox,
  TILE_ZOOM,
  type TileCoord,
  bboxToTiles,
} from '../../shared/tileGrid.ts';
import type {
  ChargePointFeature,
  ChargePointFeatureCollection,
} from '../types/charging.ts';
import {
  RateLimitExceededError,
  RequestRateLimiter,
  parseRetryAfterMs,
} from './rateLimiter.ts';

export interface TileLoadResult {
  features: ChargePointFeature[];
  tileCount: number;
  truncated: boolean;
  stale: boolean;
  fetchedAt: string;
}

interface CachedTile {
  features: ChargePointFeature[];
  truncated: boolean;
  stale: boolean;
  fetchedAt: string;
  expiresAt: number;
}

export interface TileClientOptions {
  /** Base URL for `/tiles/13/{x}/{y}` (Cloudflare Worker in prod, `/api` in Vite dev). */
  apiBaseUrl?: string;
  /** Client-side in-memory tile TTL in ms (default 60s, matching Worker cache). */
  cacheTtlMs?: number;
  fetchImpl?: typeof fetch;
  rateLimiter?: RequestRateLimiter;
}

function resolveDefaultApiBaseUrl(): string {
  const configured = import.meta.env?.VITE_TILE_API_BASE?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return '/api';
}

export class TileClient {
  private readonly apiBaseUrl: string;
  private readonly cacheTtlMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly rateLimiter: RequestRateLimiter;
  private readonly cache = new Map<string, CachedTile>();

  constructor(options: TileClientOptions = {}) {
    this.apiBaseUrl = (options.apiBaseUrl ?? resolveDefaultApiBaseUrl()).replace(
      /\/+$/,
      '',
    );
    this.cacheTtlMs = options.cacheTtlMs ?? 60_000;
    this.fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
    this.rateLimiter =
      options.rateLimiter ??
      new RequestRateLimiter({
        requestsPerSecond: 5,
        maxConcurrent: 4,
        maxRetries: 2,
        baseBackoffMs: 600,
      });
  }

  clearCache(): void {
    this.cache.clear();
  }

  private async fetchSingleTile(
    tile: TileCoord,
    signal?: AbortSignal,
    bypassCache = false,
  ): Promise<CachedTile> {
    const now = Date.now();
    if (!bypassCache) {
      const cached = this.cache.get(tile.key);
      if (cached && cached.expiresAt > now) {
        return cached;
      }
    }

    const url = `${this.apiBaseUrl}/tiles/${tile.z}/${tile.x}/${tile.y}`;

    return this.rateLimiter.schedule(async () => {
      const res = await this.fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/geo+json, application/json' },
        signal,
      });

      if (res.status === 429) {
        const retryAfterMs = parseRetryAfterMs(res.headers.get('Retry-After'), 1000);
        throw new RateLimitExceededError(retryAfterMs);
      }

      if (!res.ok) {
        throw new Error(`Fout bij ophalen laadpalen (HTTP ${res.status})`);
      }

      const data = (await res.json()) as ChargePointFeatureCollection;
      const cacheStatus = res.headers.get('X-Cache-Status') ?? '';
      const entry: CachedTile = {
        features: Array.isArray(data.features) ? data.features : [],
        truncated: res.headers.get('X-Truncated') === 'true',
        stale: cacheStatus.startsWith('STALE'),
        fetchedAt: res.headers.get('X-Fetched-At') ?? new Date().toISOString(),
        expiresAt: Date.now() + this.cacheTtlMs,
      };

      this.cache.set(tile.key, entry);
      return entry;
    }, signal);
  }

  async loadStationsInBounds(
    bbox: BBox,
    options: { signal?: AbortSignal; bypassCache?: boolean } = {},
  ): Promise<TileLoadResult> {
    const tiles = bboxToTiles(bbox, TILE_ZOOM);
    if (tiles.length === 0) {
      return {
        features: [],
        tileCount: 0,
        truncated: false,
        stale: false,
        fetchedAt: new Date().toISOString(),
      };
    }

    const tileEntries = await Promise.all(
      tiles.map((tile) =>
        this.fetchSingleTile(tile, options.signal, options.bypassCache),
      ),
    );

    const byId = new Map<string, ChargePointFeature>();
    let truncated = false;
    let stale = false;
    let latestFetchedAt = '';

    for (const entry of tileEntries) {
      if (entry.truncated) truncated = true;
      if (entry.stale) stale = true;
      if (entry.fetchedAt > latestFetchedAt) latestFetchedAt = entry.fetchedAt;
      for (const feature of entry.features) {
        byId.set(feature.id, feature);
      }
    }

    return {
      features: Array.from(byId.values()),
      tileCount: tiles.length,
      truncated,
      stale,
      fetchedAt: latestFetchedAt || new Date().toISOString(),
    };
  }
}

export const defaultTileClient = new TileClient();
