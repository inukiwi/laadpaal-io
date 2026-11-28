import { describe, expect, it, vi } from 'vitest';
import { RequestRateLimiter } from '../rateLimiter.ts';
import { TileClient } from '../tileClient.ts';

describe('TileClient', () => {
  const utrechtBbox = [5.11, 52.085, 5.125, 52.095] as const;

  it('caches tiles in memory across repeated loads and deduplicates features', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              id: 'shared-station',
              geometry: { type: 'Point', coordinates: [5.12, 52.09] },
              properties: {
                address: 'Domplein 1',
                cpo_id: 'TEST',
                last_updated: '2026-11-28T10:00:00Z',
                availabilities: [],
              },
            },
          ],
        }),
        {
          status: 200,
          headers: {
            'X-Fetched-At': '2026-11-28T10:00:00Z',
            'X-Cache-Status': 'MISS',
          },
        },
      ),
    );

    const client = new TileClient({
      apiBaseUrl: '/api',
      cacheTtlMs: 60_000,
      fetchImpl: fetchMock as unknown as typeof fetch,
      rateLimiter: new RequestRateLimiter({
        requestsPerSecond: 50,
        maxConcurrent: 4,
      }),
    });

    const first = await client.loadStationsInBounds(utrechtBbox);
    expect(first.features).toHaveLength(1);
    const initialCalls = fetchMock.mock.calls.length;
    expect(initialCalls).toBeGreaterThanOrEqual(1);

    const second = await client.loadStationsInBounds(utrechtBbox);
    expect(second.features).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(initialCalls);

    await client.loadStationsInBounds(utrechtBbox, { bypassCache: true });
    expect(fetchMock).toHaveBeenCalledTimes(initialCalls * 2);
  });

  it('retries with backoff on HTTP 429 and succeeds', async () => {
    let calls = 0;
    const fetchMock = vi.fn().mockImplementation(async () => {
      calls += 1;
      if (calls === 1) {
        return new Response('Too many requests', {
          status: 429,
          headers: { 'Retry-After': '0' },
        });
      }
      return new Response(
        JSON.stringify({ type: 'FeatureCollection', features: [] }),
        { status: 200 },
      );
    });

    const client = new TileClient({
      apiBaseUrl: '/api',
      fetchImpl: fetchMock as unknown as typeof fetch,
      rateLimiter: new RequestRateLimiter({
        requestsPerSecond: 100,
        maxConcurrent: 2,
        maxRetries: 2,
        baseBackoffMs: 10,
      }),
    });

    const result = await client.loadStationsInBounds([5.118, 52.089, 5.122, 52.091]);
    expect(result.features).toEqual([]);
    expect(calls).toBeGreaterThanOrEqual(2);
  });
});
