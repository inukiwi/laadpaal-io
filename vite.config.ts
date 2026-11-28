import react from '@vitejs/plugin-react';
import { type Plugin, defineConfig } from 'vite';
import {
  DotnlUpstreamError,
  type MergedTileResult,
  fetchMergedTileFromDotnl,
} from './shared/dotnlTileFetcher.ts';
import {
  TILE_ZOOM,
  isTileInNetherlands,
  tileToBbox,
} from './shared/tileGrid.ts';

interface DevCacheEntry {
  result: MergedTileResult;
  expiresAt: number;
  staleUntil: number;
}

/**
 * Local Vite dev middleware mirroring the Cloudflare Worker `/tiles/13/:x/:y` endpoint,
 * including pagination merging and 60s caching so local development matches production behavior.
 */
function dotnlTileDevPlugin(): Plugin {
  const cache = new Map<string, DevCacheEntry>();
  const TILE_REGEX = /^\/api\/tiles\/(\d+)\/(\d+)\/(\d+)(?:\?.*)?$/;

  return {
    name: 'dotnl-tile-dev-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || req.method !== 'GET') {
          next();
          return;
        }
        const match = req.url.match(TILE_REGEX);
        if (!match) {
          next();
          return;
        }

        const z = Number.parseInt(match[1], 10);
        const x = Number.parseInt(match[2], 10);
        const y = Number.parseInt(match[3], 10);

        if (!isTileInNetherlands(z, x, y)) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: `Invalid tile (${z}/${x}/${y}); expected zoom ${TILE_ZOOM} within NL.`,
            }),
          );
          return;
        }

        const key = `${z}/${x}/${y}`;
        const now = Date.now();
        const cached = cache.get(key);

        if (cached && cached.expiresAt > now) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
          res.setHeader('X-Total-Count', String(cached.result.totalCount));
          res.setHeader('X-Tile-Pages', String(cached.result.pageCount));
          res.setHeader('X-Truncated', cached.result.truncated ? 'true' : 'false');
          res.setHeader('X-Fetched-At', cached.result.fetchedAt);
          res.setHeader('X-Cache-Status', 'HIT');
          res.end(cached.result.rawBody);
          return;
        }

        try {
          const result = await fetchMergedTileFromDotnl(tileToBbox(z, x, y));
          cache.set(key, {
            result,
            expiresAt: now + 60_000,
            staleUntil: now + 600_000,
          });

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
          res.setHeader('X-Total-Count', String(result.totalCount));
          res.setHeader('X-Tile-Pages', String(result.pageCount));
          res.setHeader('X-Truncated', result.truncated ? 'true' : 'false');
          res.setHeader('X-Fetched-At', result.fetchedAt);
          res.setHeader('X-Cache-Status', 'MISS');
          res.end(result.rawBody);
        } catch (err) {
          if (
            err instanceof DotnlUpstreamError &&
            (err.status === 429 || err.status >= 500) &&
            cached &&
            cached.staleUntil > now
          ) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
            res.setHeader('X-Total-Count', String(cached.result.totalCount));
            res.setHeader('X-Tile-Pages', String(cached.result.pageCount));
            res.setHeader('X-Truncated', cached.result.truncated ? 'true' : 'false');
            res.setHeader('X-Fetched-At', cached.result.fetchedAt);
            res.setHeader('X-Cache-Status', `STALE-${err.status}`);
            res.end(cached.result.rawBody);
            return;
          }

          res.statusCode = err instanceof DotnlUpstreamError ? err.status : 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Upstream fetch failed',
            }),
          );
        }
      });
    },
  };
}

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), dotnlTileDevPlugin()],
  worker: {
    format: 'es',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/maplibre-gl')) {
            return 'maplibre';
          }
          if (
            id.includes('node_modules/@m3e/') ||
            id.includes('node_modules/lit') ||
            id.includes('node_modules/@lit/')
          ) {
            return 'm3e';
          }
          if (
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },
});
