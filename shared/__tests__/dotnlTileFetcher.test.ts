import { describe, expect, it, vi } from 'vitest';
import {
  DOTNL_FEATURES_ENDPOINT,
  DotnlUpstreamError,
  extractNextCursor,
  fetchMergedTileFromDotnl,
} from '../dotnlTileFetcher.ts';

describe('extractNextCursor', () => {
  it('extracts cursor even when NDW Link header omits the v1 path prefix', () => {
    const header =
      '<https://dotnl.ndw.nu/api/rest/geojson/features?bbox=5.05,52.05,5.20,52.15&cursor=abc123%3D%3D>; rel="next"';
    expect(extractNextCursor(header)).toBe('abc123==');
  });

  it('returns null when there is no rel=next link', () => {
    expect(extractNextCursor(null)).toBeNull();
    expect(
      extractNextCursor('<https://dotnl.ndw.nu/api/features?cursor=xyz>; rel="prev"'),
    ).toBeNull();
  });
});

describe('fetchMergedTileFromDotnl', () => {
  const smallBbox = [5.1, 52.08, 5.14, 52.11] as const;

  it('uses zero-parse fast path when response fits in a single page', async () => {
    const rawJson = JSON.stringify({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', id: 'f-1' }],
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(rawJson, {
        status: 200,
        headers: {
          'Content-Type': 'application/geo+json',
          'X-Total-Count': '1',
          'X-Page-Count': '1',
        },
      }),
    );

    const res = await fetchMergedTileFromDotnl(smallBbox, {
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      headers: {
        Accept: 'application/geo+json, application/json',
        'User-Agent': 'laadpaal.io/1.0 (+https://laadpaal.io)',
        Referer: 'https://laadpaal.io/',
      },
    });
    expect(res.rawBody).toBe(rawJson);
    expect(res.pageCount).toBe(1);
    expect(res.totalCount).toBe(1);
    expect(res.truncated).toBe(false);
  });

  it('merges multiple cursor pages and deduplicates features by id', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            type: 'FeatureCollection',
            features: [
              { type: 'Feature', id: 'f-1' },
              { type: 'Feature', id: 'f-2' },
            ],
          }),
          {
            status: 200,
            headers: {
              'X-Total-Count': '3',
              'X-Page-Count': '2',
              Link: '<https://dotnl.ndw.nu/api/rest/geojson/features?bbox=5.1,52.08,5.14,52.11&cursor=page2token>; rel="next"',
            },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            type: 'FeatureCollection',
            features: [
              { type: 'Feature', id: 'f-2' }, // duplicate across pages
              { type: 'Feature', id: 'f-3' },
            ],
          }),
          {
            status: 200,
            headers: {
              'X-Total-Count': '3',
              'X-Page-Count': '2',
            },
          },
        ),
      );

    const res = await fetchMergedTileFromDotnl(smallBbox, {
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain(`${DOTNL_FEATURES_ENDPOINT}?bbox=`);
    expect(fetchMock.mock.calls[1][0]).toContain('cursor=page2token');

    const parsed = JSON.parse(res.rawBody) as { features: Array<{ id: string }> };
    expect(parsed.features.map((f) => f.id)).toEqual(['f-1', 'f-2', 'f-3']);
    expect(res.pageCount).toBe(2);
    expect(res.truncated).toBe(false);
  });

  it('marks result as truncated when maxPages is reached with remaining cursor', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          type: 'FeatureCollection',
          features: [{ type: 'Feature', id: `f-${fetchMock.mock.calls.length}` }],
        }),
        {
          status: 200,
          headers: {
            'X-Total-Count': '5000',
            Link: '<https://dotnl.ndw.nu/api/rest/geojson/features?cursor=more>; rel="next"',
          },
        },
      ),
    );

    const res = await fetchMergedTileFromDotnl(smallBbox, {
      maxPages: 2,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.pageCount).toBe(2);
    expect(res.truncated).toBe(true);
  });

  it('rejects bounding boxes larger than 1.0 deg² without calling upstream', async () => {
    const fetchMock = vi.fn();
    await expect(
      fetchMergedTileFromDotnl([3.5, 51.0, 5.5, 52.5], {
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).rejects.toThrow(DotnlUpstreamError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
