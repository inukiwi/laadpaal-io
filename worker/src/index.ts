import {
  DotnlUpstreamError,
  fetchMergedTileFromDotnl,
} from '../../shared/dotnlTileFetcher.ts';
import {
  TILE_ZOOM,
  isTileInNetherlands,
  tileToBbox,
} from '../../shared/tileGrid.ts';

export interface Env {
  /** Comma-separated strict list of allowed Origin values (e.g. "https://user.github.io,http://localhost:5173"). */
  ALLOWED_ORIGINS?: string;
  /** Primary edge cache duration in seconds (default 60). */
  CACHE_TTL_SECONDS?: string;
  /** Stale fallback retention duration in seconds for 429/5xx resilience (default 600). */
  STALE_TTL_SECONDS?: string;
}

const EXPOSED_HEADERS =
  'X-Total-Count, X-Tile-Pages, X-Truncated, X-Cache-Status, X-Fetched-At';

const TILE_PATH_REGEX = /^\/tiles\/(\d+)\/(\d+)\/(\d+)$/;

export function parseAllowedOrigins(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  const origins = raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter((entry) => entry.length > 0 && entry !== '*');
  return new Set(origins);
}

/**
 * Strictly validates the request's Origin header against ALLOWED_ORIGINS.
 * Never falls back to `*`. Returns the matched Origin or null if disallowed.
 */
export function resolveAllowedOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get('Origin')?.trim().replace(/\/+$/, '');
  if (!origin) return null;
  const allowlist = parseAllowedOrigins(env.ALLOWED_ORIGINS);
  return allowlist.has(origin) ? origin : null;
}

function buildCorsHeaders(allowedOrigin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': EXPOSED_HEADERS,
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonError(
  status: number,
  message: string,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
      ...extraHeaders,
    },
  });
}

function withCorsAndStatus(
  source: Response,
  allowedOrigin: string,
  cacheStatus: string,
  overrideCacheControl?: string,
): Response {
  const headers = new Headers(source.headers);
  const cors = buildCorsHeaders(allowedOrigin);
  for (const [key, value] of Object.entries(cors)) {
    headers.set(key, value);
  }
  headers.set('X-Cache-Status', cacheStatus);
  if (overrideCacheControl) {
    headers.set('Cache-Control', overrideCacheControl);
  }
  return new Response(source.body, {
    status: source.status,
    statusText: source.statusText,
    headers,
  });
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const allowedOrigin = resolveAllowedOrigin(request, env);
    if (!allowedOrigin) {
      return jsonError(403, 'Origin is not allowed by CORS policy.');
    }

    const corsHeaders = buildCorsHeaders(allowedOrigin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'GET') {
      return jsonError(405, 'Only GET and OPTIONS are supported.', corsHeaders);
    }

    const url = new URL(request.url);
    const match = url.pathname.match(TILE_PATH_REGEX);
    if (!match) {
      return jsonError(
        404,
        `Not found. Expected GET /tiles/${TILE_ZOOM}/{x}/{y}`,
        corsHeaders,
      );
    }

    const z = Number.parseInt(match[1], 10);
    const x = Number.parseInt(match[2], 10);
    const y = Number.parseInt(match[3], 10);

    if (!isTileInNetherlands(z, x, y)) {
      return jsonError(
        400,
        `Invalid tile coordinate (${z}/${x}/${y}). Only zoom ${TILE_ZOOM} tiles within the Netherlands are supported.`,
        corsHeaders,
      );
    }

    const cacheTtl = Math.max(
      15,
      Number.parseInt(env.CACHE_TTL_SECONDS ?? '60', 10) || 60,
    );
    const staleTtl = Math.max(
      cacheTtl,
      Number.parseInt(env.STALE_TTL_SECONDS ?? '600', 10) || 600,
    );

    const cache = caches.default;
    const freshCacheKey = new Request(`https://cache.laadpaal.io/tiles/${z}/${x}/${y}`);
    const staleCacheKey = new Request(`https://cache.laadpaal.io/stale/tiles/${z}/${x}/${y}`);

    const cachedFresh = await cache.match(freshCacheKey);
    if (cachedFresh) {
      return withCorsAndStatus(cachedFresh, allowedOrigin, 'HIT');
    }

    try {
      const bbox = tileToBbox(z, x, y);
      const result = await fetchMergedTileFromDotnl(bbox);

      const baseHeaders = {
        'Content-Type': 'application/geo+json; charset=utf-8',
        'X-Total-Count': String(result.totalCount),
        'X-Tile-Pages': String(result.pageCount),
        'X-Truncated': result.truncated ? 'true' : 'false',
        'X-Fetched-At': result.fetchedAt,
      };

      const freshCacheResponse = new Response(result.rawBody, {
        status: 200,
        headers: {
          ...baseHeaders,
          'Cache-Control': `public, max-age=${cacheTtl}, s-maxage=${cacheTtl}`,
        },
      });

      const staleCacheResponse = new Response(result.rawBody, {
        status: 200,
        headers: {
          ...baseHeaders,
          'Cache-Control': `public, max-age=${staleTtl}, s-maxage=${staleTtl}`,
        },
      });

      ctx.waitUntil(
        Promise.all([
          cache.put(freshCacheKey, freshCacheResponse),
          cache.put(staleCacheKey, staleCacheResponse),
        ]),
      );

      return new Response(result.rawBody, {
        status: 200,
        headers: {
          ...baseHeaders,
          ...corsHeaders,
          'Cache-Control': `public, max-age=${cacheTtl}`,
          'X-Cache-Status': 'MISS',
        },
      });
    } catch (err) {
      if (err instanceof DotnlUpstreamError && (err.status === 429 || err.status >= 500)) {
        const cachedStale = await cache.match(staleCacheKey);
        if (cachedStale) {
          return withCorsAndStatus(
            cachedStale,
            allowedOrigin,
            `STALE-${err.status}`,
            'no-store',
          );
        }

        const retryHeaders: Record<string, string> = { ...corsHeaders };
        if (err.retryAfter) {
          retryHeaders['Retry-After'] = err.retryAfter;
        }
        return jsonError(err.status, err.message, retryHeaders);
      }

      const status = err instanceof DotnlUpstreamError ? err.status : 502;
      const message = err instanceof Error ? err.message : 'Upstream fetch failed';
      return jsonError(status, message, corsHeaders);
    }
  },
};
