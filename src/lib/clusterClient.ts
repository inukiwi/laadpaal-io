import type { BBox } from '../../shared/tileGrid.ts';
import type { ClusterMeta, ClusterPoint, ClusterTuple } from '../types/charging.ts';

const clusterCache = new Map<number, ClusterPoint[]>();
let metaPromise: Promise<ClusterMeta | null> | null = null;

export const CLUSTER_DATASET_MIN_ZOOM = 5;
export const CLUSTER_DATASET_MAX_ZOOM = 13;
const CLUSTER_CLICK_ZOOM_STEP = 1.65;
const CLUSTER_CLICK_MAX_ZOOM = 14.2;

/**
 * Maps a MapLibre zoom level (512px tile scale) to the static Supercluster zoom (256px extent).
 * - z9+ uses `Math.floor(mapZoom)` for clean ~120–155px median spacing across city/neighborhood zooms.
 * - z7–z8 steps up one tier earlier (`z8` at 7.0–8.19, `z9` from 8.2) so the national and provincial
 *   views stay richly populated while still guaranteeing zero badge overlap.
 */
export function resolveClusterZoom(mapZoom: number): number {
  if (mapZoom < 6.0) return 6;
  if (mapZoom < 7.0) return 7;
  if (mapZoom < 8.2) return 8;
  if (mapZoom < 10.0) return 9;
  return Math.min(
    CLUSTER_DATASET_MAX_ZOOM,
    Math.max(CLUSTER_DATASET_MIN_ZOOM, Math.floor(mapZoom)),
  );
}

/**
 * Computes a smooth step-by-step target zoom when clicking a cluster (+1.65 levels per click),
 * never skipping straight past intermediate city/neighborhood cluster levels.
 */
export function resolveClusterClickZoom(
  currentZoom: number,
  liveMinZoom: number,
): number {
  const stepped = currentZoom + CLUSTER_CLICK_ZOOM_STEP;
  if (stepped >= liveMinZoom - 0.15) {
    return Math.min(CLUSTER_CLICK_MAX_ZOOM, Math.max(liveMinZoom + 0.4, stepped));
  }
  return Math.min(CLUSTER_CLICK_MAX_ZOOM, stepped);
}

function resolveAssetBase(): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

export async function loadClusterMeta(): Promise<ClusterMeta | null> {
  if (!metaPromise) {
    metaPromise = fetch(`${resolveAssetBase()}data/clusters/meta.json`)
      .then((res) => (res.ok ? (res.json() as Promise<ClusterMeta>) : null))
      .catch(() => null);
  }
  return metaPromise;
}

export async function loadClustersForZoom(
  zoom: number,
  bbox?: BBox,
): Promise<ClusterPoint[]> {
  const clampedZoom = Math.max(5, Math.min(13, Math.floor(zoom)));
  let points = clusterCache.get(clampedZoom);

  if (!points) {
    const res = await fetch(`${resolveAssetBase()}data/clusters/z${clampedZoom}.json`);
    if (!res.ok) {
      throw new Error(`Kan geclusterde data voor zoom ${clampedZoom} niet laden.`);
    }
    const tuples = (await res.json()) as ClusterTuple[];
    points = tuples.map(
      ([lon, lat, locationCount, connectorCount, fastDcCount, expansionZoom]) => ({
        lon,
        lat,
        locationCount,
        connectorCount,
        fastDcCount,
        expansionZoom,
      }),
    );
    clusterCache.set(clampedZoom, points);
  }

  if (!bbox) return points;

  const [minLon, minLat, maxLon, maxLat] = bbox;
  const padLon = (maxLon - minLon) * 0.15;
  const padLat = (maxLat - minLat) * 0.15;

  return points.filter(
    (point) =>
      point.lon >= minLon - padLon &&
      point.lon <= maxLon + padLon &&
      point.lat >= minLat - padLat &&
      point.lat <= maxLat + padLat,
  );
}
