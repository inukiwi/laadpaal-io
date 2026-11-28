export type BBox = readonly [minLon: number, minLat: number, maxLon: number, maxLat: number];

export interface TileCoord {
  z: number;
  x: number;
  y: number;
  key: string;
}

/** Fixed slippy tile zoom used for live DOT-NL viewport snapping (~3 km × 3 km in NL). */
export const TILE_ZOOM = 13;

/** Generous bounding box covering the Netherlands + border margins. */
export const NL_BOUNDS = {
  minLon: 3.1,
  minLat: 50.6,
  maxLon: 7.3,
  maxLat: 53.7,
} as const;

/** Maximum bounding box area allowed by the NDW DOT-NL GeoJSON API (in deg²). */
export const DOTNL_MAX_BBOX_AREA_DEG2 = 1.0;

export function lonToTileX(lon: number, zoom: number): number {
  const n = 2 ** zoom;
  const raw = Math.floor(((lon + 180) / 360) * n);
  return Math.max(0, Math.min(n - 1, raw));
}

export function latToTileY(lat: number, zoom: number): number {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = (clampedLat * Math.PI) / 180;
  const n = 2 ** zoom;
  const raw = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return Math.max(0, Math.min(n - 1, raw));
}

export function tileXToLon(x: number, zoom: number): number {
  return (x / 2 ** zoom) * 360 - 180;
}

export function tileYToLat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** zoom;
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
}

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/** Converts a slippy tile coordinate (z, x, y) into an EPSG:4326 bounding box. */
export function tileToBbox(zoom: number, x: number, y: number): BBox {
  const minLon = roundCoord(tileXToLon(x, zoom));
  const maxLon = roundCoord(tileXToLon(x + 1, zoom));
  // Slippy Y increases southward, so y+1 is minLat and y is maxLat.
  const minLat = roundCoord(tileYToLat(y + 1, zoom));
  const maxLat = roundCoord(tileYToLat(y, zoom));
  return [minLon, minLat, maxLon, maxLat];
}

export function computeBboxArea(bbox: BBox): number {
  const [minLon, minLat, maxLon, maxLat] = bbox;
  if (maxLon <= minLon || maxLat <= minLat) return 0;
  return (maxLon - minLon) * (maxLat - minLat);
}

export function formatBbox(bbox: BBox): string {
  return bbox.map((v) => v.toFixed(6)).join(',');
}

/** Validates that a tile coordinate is an integer tile intersecting the Netherlands. */
export function isTileInNetherlands(zoom: number, x: number, y: number): boolean {
  if (!Number.isInteger(zoom) || !Number.isInteger(x) || !Number.isInteger(y)) {
    return false;
  }
  if (zoom !== TILE_ZOOM) {
    return false;
  }
  const maxIndex = 2 ** zoom - 1;
  if (x < 0 || x > maxIndex || y < 0 || y > maxIndex) {
    return false;
  }
  const [minLon, minLat, maxLon, maxLat] = tileToBbox(zoom, x, y);
  return (
    maxLon >= NL_BOUNDS.minLon &&
    minLon <= NL_BOUNDS.maxLon &&
    maxLat >= NL_BOUNDS.minLat &&
    minLat <= NL_BOUNDS.maxLat
  );
}

/**
 * Returns all slippy tiles at `zoom` intersecting `bbox`, clamped to NL_BOUNDS.
 * If the viewport spans more than `maxTiles`, tiles closest to the viewport center are returned first.
 */
export function bboxToTiles(bbox: BBox, zoom = TILE_ZOOM, maxTiles = 25): TileCoord[] {
  const minLon = Math.max(bbox[0], NL_BOUNDS.minLon);
  const minLat = Math.max(bbox[1], NL_BOUNDS.minLat);
  const maxLon = Math.min(bbox[2], NL_BOUNDS.maxLon);
  const maxLat = Math.min(bbox[3], NL_BOUNDS.maxLat);

  if (minLon >= maxLon || minLat >= maxLat) {
    return [];
  }

  const minX = lonToTileX(minLon, zoom);
  const maxX = lonToTileX(maxLon, zoom);
  const minY = latToTileY(maxLat, zoom);
  const maxY = latToTileY(minLat, zoom);

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const tiles: TileCoord[] = [];
  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      tiles.push({ z: zoom, x, y, key: `${zoom}/${x}/${y}` });
    }
  }

  tiles.sort((a, b) => {
    const distA = (a.x - centerX) ** 2 + (a.y - centerY) ** 2;
    const distB = (b.x - centerX) ** 2 + (b.y - centerY) ** 2;
    return distA - distB;
  });

  return tiles.slice(0, maxTiles);
}
