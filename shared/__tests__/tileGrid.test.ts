import { describe, expect, it } from 'vitest';
import {
  DOTNL_MAX_BBOX_AREA_DEG2,
  TILE_ZOOM,
  bboxToTiles,
  computeBboxArea,
  isTileInNetherlands,
  latToTileY,
  lonToTileX,
  tileToBbox,
} from '../tileGrid.ts';

describe('tileGrid', () => {
  it('converts Utrecht coordinates to a valid z13 tile within NL bounds', () => {
    const lon = 5.1214;
    const lat = 52.0907;
    const x = lonToTileX(lon, TILE_ZOOM);
    const y = latToTileY(lat, TILE_ZOOM);

    expect(isTileInNetherlands(TILE_ZOOM, x, y)).toBe(true);

    const bbox = tileToBbox(TILE_ZOOM, x, y);
    expect(bbox[0]).toBeLessThanOrEqual(lon);
    expect(bbox[2]).toBeGreaterThanOrEqual(lon);
    expect(bbox[1]).toBeLessThanOrEqual(lat);
    expect(bbox[3]).toBeGreaterThanOrEqual(lat);

    const area = computeBboxArea(bbox);
    expect(area).toBeGreaterThan(0);
    expect(area).toBeLessThan(0.01);
    expect(area).toBeLessThan(DOTNL_MAX_BBOX_AREA_DEG2);
  });

  it('rejects non-NL tiles and non-z13 zooms', () => {
    // New York at z13
    const nyX = lonToTileX(-74.006, TILE_ZOOM);
    const nyY = latToTileY(40.7128, TILE_ZOOM);
    expect(isTileInNetherlands(TILE_ZOOM, nyX, nyY)).toBe(false);

    // Wrong zoom
    expect(isTileInNetherlands(12, 2105, 1350)).toBe(false);
    // Negative / non-integer
    expect(isTileInNetherlands(TILE_ZOOM, -1, 2700)).toBe(false);
    expect(isTileInNetherlands(TILE_ZOOM, 4211.5, 2700)).toBe(false);
  });

  it('returns center-sorted z13 tiles intersecting a viewport bbox', () => {
    const utrechtViewport = [5.08, 52.07, 5.16, 52.12] as const;
    const tiles = bboxToTiles(utrechtViewport);

    expect(tiles.length).toBeGreaterThanOrEqual(4);
    expect(tiles.length).toBeLessThanOrEqual(12);
    for (const tile of tiles) {
      expect(tile.z).toBe(TILE_ZOOM);
      expect(isTileInNetherlands(tile.z, tile.x, tile.y)).toBe(true);
    }
  });

  it('returns an empty list for a viewport completely outside NL', () => {
    expect(bboxToTiles([-74.1, 40.6, -73.9, 40.8])).toEqual([]);
  });
});
