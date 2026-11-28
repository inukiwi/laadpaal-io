import { isPointInNetherlands } from '../../shared/nlBoundary.ts';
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

const COS_NL_LAT = Math.cos((52.13 * Math.PI) / 180);

/**
 * Minimum location count required for a standalone cluster at zoomed-out country/province
 * levels. Smaller edge clusters (e.g. border corners or islands) are absorbed into their
 * nearest hub so counts remain accurate without visual clutter.
 */
export function getMinStandaloneClusterCount(clusterZoom: number): number {
  if (clusterZoom <= 6) return 100;
  if (clusterZoom === 7) return 75;
  if (clusterZoom === 8) return 50;
  if (clusterZoom === 9) return 15;
  return 0;
}

/**
 * Absorbs tiny outlier/edge clusters below the zoom's minimum threshold into their
 * geographically nearest larger hub, preserving total location/connector/fast-DC counts.
 */
export function consolidateTinyClusters(
  points: ClusterPoint[],
  clusterZoom: number,
): ClusterPoint[] {
  const minCount = getMinStandaloneClusterCount(clusterZoom);
  if (minCount <= 0 || points.length <= 1) return points;

  const hubs: ClusterPoint[] = [];
  const tiny: ClusterPoint[] = [];

  for (const point of points) {
    if (point.locationCount >= minCount) {
      hubs.push({ ...point });
    } else {
      tiny.push(point);
    }
  }

  if (hubs.length === 0 || tiny.length === 0) {
    return points;
  }

  for (const small of tiny) {
    let nearest = hubs[0];
    let bestDistSq = Number.POSITIVE_INFINITY;

    for (const hub of hubs) {
      const dx = (small.lon - hub.lon) * COS_NL_LAT;
      const dy = small.lat - hub.lat;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        nearest = hub;
      }
    }

    nearest.locationCount += small.locationCount;
    nearest.connectorCount += small.connectorCount;
    nearest.fastDcCount += small.fastDcCount;
  }

  return hubs;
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
    const dutchClusters: ClusterPoint[] = [];
    for (const [lon, lat, locationCount, connectorCount, fastDcCount, expansionZoom] of tuples) {
      if (!isPointInNetherlands(lon, lat)) continue;
      dutchClusters.push({
        lon,
        lat,
        locationCount,
        connectorCount,
        fastDcCount,
        expansionZoom,
      });
    }
    points = consolidateTinyClusters(dutchClusters, clampedZoom);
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
