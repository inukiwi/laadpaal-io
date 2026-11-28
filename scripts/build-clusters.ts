import fs from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import Supercluster from 'supercluster';
import {
  type CityChargingStats,
  type CityStatsDataset,
  DUTCH_CITIES,
  matchCityForPoint,
} from '../shared/dutchCities.ts';
import { isPointInNetherlands } from '../shared/nlBoundary.ts';

export const BULK_GEOJSON_URL = 'https://opendata.ndw.nu/charging_point_locations.geojson.gz';
export const CLUSTER_MIN_ZOOM = 5;
export const CLUSTER_MAX_ZOOM = 13;
export const LIVE_MIN_ZOOM = 14;

/** [lon, lat, locationCount, connectorCount, fastDcCount, expansionZoom] */
export type ClusterTuple = [number, number, number, number, number, number];

export interface ClusterMeta {
  generatedAt: string;
  sourceUrl: string;
  totalLocations: number;
  totalConnectors: number;
  fastDcLocations: number;
  minZoom: number;
  maxZoom: number;
  liveMinZoom: number;
}

interface RawAvailability {
  total?: number;
  power_max?: number;
  power_type?: string;
  connector_type?: string;
}

interface RawFeature {
  type: 'Feature';
  id?: string;
  geometry?: {
    type?: string;
    coordinates?: [number, number];
  };
  properties?: {
    address?: string | null;
    availabilities?: RawAvailability[] | null;
  };
}

export interface RawFeatureCollection {
  type: 'FeatureCollection';
  features: RawFeature[];
}

interface PointProps {
  locationCount: number;
  connectorCount: number;
  fastDcCount: number;
}

function normalizePowerKw(powerMax: number): number {
  if (!Number.isFinite(powerMax) || powerMax <= 0) return 0;
  return powerMax > 500 ? powerMax / 1000 : powerMax;
}

function roundCoord4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function createEmptyCityStatsMap(): Map<string, CityChargingStats> {
  const map = new Map<string, CityChargingStats>();
  for (const city of DUTCH_CITIES) {
    map.set(city.slug, {
      slug: city.slug,
      totalLocations: 0,
      totalConnectors: 0,
      fastDcLocations: 0,
      maxPowerKw: 0,
      type2Locations: 0,
      ccsLocations: 0,
      chademoLocations: 0,
    });
  }
  return map;
}

function mapToCityStatsRecord(
  map: Map<string, CityChargingStats>,
): Record<string, CityChargingStats> {
  const record: Record<string, CityChargingStats> = {};
  for (const [slug, stats] of map) {
    record[slug] = stats;
  }
  return record;
}

/**
 * Fallback city aggregation built from precomputed `z13.json` cluster tuples when
 * full raw NDW feature data (`cities.json`) is not present locally.
 */
export function buildCityStatsFromClusterTuples(
  tuples: readonly ClusterTuple[],
  generatedAt: string,
): CityStatsDataset {
  const map = createEmptyCityStatsMap();
  for (const [lon, lat, locationCount, connectorCount, fastDcCount] of tuples) {
    const city = matchCityForPoint(lon, lat);
    if (!city) continue;
    const stats = map.get(city.slug);
    if (!stats) continue;
    stats.totalLocations += locationCount;
    stats.totalConnectors += connectorCount;
    stats.fastDcLocations += fastDcCount;
  }
  return {
    generatedAt,
    cities: mapToCityStatsRecord(map),
  };
}

export interface BuiltClusterDatasets {
  meta: ClusterMeta;
  byZoom: Record<number, ClusterTuple[]>;
  cityStats: CityStatsDataset;
}

/**
 * Pure preprocessing function turning a GeoJSON FeatureCollection into compact per-zoom
 * cluster tuple arrays (z5..z13) and per-city stats suitable for static GitHub Pages hosting.
 */
export function buildClusterDatasets(
  collection: RawFeatureCollection,
  options?: { generatedAt?: string; sourceUrl?: string },
): BuiltClusterDatasets {
  const points: GeoJSON.Feature<GeoJSON.Point, PointProps>[] = [];
  const cityStatsMap = createEmptyCityStatsMap();
  let totalConnectors = 0;
  let fastDcLocations = 0;

  for (const feature of collection.features) {
    if (feature.geometry?.type !== 'Point') continue;
    const coords = feature.geometry.coordinates;
    if (
      !Array.isArray(coords) ||
      coords.length < 2 ||
      !Number.isFinite(coords[0]) ||
      !Number.isFinite(coords[1]) ||
      !isPointInNetherlands(coords[0], coords[1])
    ) {
      continue;
    }

    const availabilities = feature.properties?.availabilities ?? [];
    let connectorCount = 0;
    let isFastDc = false;
    let maxPowerKw = 0;
    let hasType2 = false;
    let hasCcs = false;
    let hasChademo = false;

    if (Array.isArray(availabilities)) {
      for (const item of availabilities) {
        if (typeof item.total === 'number' && Number.isFinite(item.total) && item.total > 0) {
          connectorCount += item.total;
        }
        if (typeof item.power_max === 'number') {
          const kw = normalizePowerKw(item.power_max);
          if (kw > maxPowerKw) maxPowerKw = kw;
          if (kw >= 50) isFastDc = true;
        }
        if (item.connector_type === 'IEC_62196_T2') {
          hasType2 = true;
        } else if (
          item.connector_type === 'IEC_62196_T2_COMBO' ||
          item.connector_type === 'IEC_62196_T1_COMBO'
        ) {
          hasCcs = true;
        } else if (item.connector_type === 'CHADEMO') {
          hasChademo = true;
        }
      }
    }

    totalConnectors += connectorCount;
    if (isFastDc) fastDcLocations += 1;

    const matchedCity = matchCityForPoint(
      coords[0],
      coords[1],
      feature.properties?.address,
    );
    if (matchedCity) {
      const stats = cityStatsMap.get(matchedCity.slug);
      if (stats) {
        stats.totalLocations += 1;
        stats.totalConnectors += connectorCount;
        if (isFastDc) stats.fastDcLocations += 1;
        const roundedKw = Math.round(maxPowerKw);
        if (roundedKw > stats.maxPowerKw) stats.maxPowerKw = roundedKw;
        if (hasType2) stats.type2Locations += 1;
        if (hasCcs) stats.ccsLocations += 1;
        if (hasChademo) stats.chademoLocations += 1;
      }
    }

    points.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [coords[0], coords[1]],
      },
      properties: {
        locationCount: 1,
        connectorCount,
        fastDcCount: isFastDc ? 1 : 0,
      },
    });
  }

  const index = new Supercluster<PointProps, PointProps>({
    minZoom: CLUSTER_MIN_ZOOM,
    maxZoom: CLUSTER_MAX_ZOOM,
    radius: 64,
    extent: 256,
    map: (props) => ({ ...props }),
    reduce: (acc, props) => {
      acc.locationCount += props.locationCount;
      acc.connectorCount += props.connectorCount;
      acc.fastDcCount += props.fastDcCount;
    },
  });

  index.load(points);

  const byZoom: Record<number, ClusterTuple[]> = {};
  const nlWorldBbox: [number, number, number, number] = [-180, -85, 180, 85];

  for (let z = CLUSTER_MIN_ZOOM; z <= CLUSTER_MAX_ZOOM; z++) {
    const rawClusters = index.getClusters(nlWorldBbox, z);
    const tuples: ClusterTuple[] = rawClusters.map((item) => {
      const [lon, lat] = item.geometry.coordinates;
      const props = item.properties as Partial<PointProps> & {
        cluster?: boolean;
        cluster_id?: number;
        point_count?: number;
      };

      const isCluster = Boolean(props.cluster && typeof props.cluster_id === 'number');
      const locationCount = props.locationCount ?? props.point_count ?? 1;
      const connectorCount = props.connectorCount ?? 0;
      const fastDcCount = props.fastDcCount ?? 0;

      let expansionZoom = LIVE_MIN_ZOOM;
      if (isCluster && typeof props.cluster_id === 'number') {
        expansionZoom = Math.min(index.getClusterExpansionZoom(props.cluster_id), LIVE_MIN_ZOOM);
      }

      return [
        roundCoord4(lon),
        roundCoord4(lat),
        locationCount,
        connectorCount,
        fastDcCount,
        expansionZoom,
      ];
    });

    byZoom[z] = tuples;
  }

  const generatedAt = options?.generatedAt ?? new Date().toISOString();
  const meta: ClusterMeta = {
    generatedAt,
    sourceUrl: options?.sourceUrl ?? BULK_GEOJSON_URL,
    totalLocations: points.length,
    totalConnectors,
    fastDcLocations,
    minZoom: CLUSTER_MIN_ZOOM,
    maxZoom: CLUSTER_MAX_ZOOM,
    liveMinZoom: LIVE_MIN_ZOOM,
  };

  const cityStats: CityStatsDataset = {
    generatedAt,
    cities: mapToCityStatsRecord(cityStatsMap),
  };

  return { meta, byZoom, cityStats };
}

async function runCli() {
  const args = process.argv.slice(2);
  const inputIdx = args.indexOf('--input');
  const outIdx = args.indexOf('--out');

  const inputPath = inputIdx >= 0 ? args[inputIdx + 1] : undefined;
  const outputDir = path.resolve(
    outIdx >= 0 && args[outIdx + 1] ? args[outIdx + 1] : 'public/data/clusters',
  );

  let rawBuffer: Buffer;
  if (inputPath) {
    console.log(`Reading local GeoJSON from ${inputPath}...`);
    rawBuffer = await fs.readFile(inputPath);
  } else {
    console.log(`Downloading ${BULK_GEOJSON_URL}...`);
    const response = await fetch(BULK_GEOJSON_URL);
    if (!response.ok) {
      throw new Error(`Failed to download NDW bulk GeoJSON: HTTP ${response.status}`);
    }
    rawBuffer = Buffer.from(await response.arrayBuffer());
  }

  const isGzipped =
    rawBuffer.length >= 2 && rawBuffer[0] === 0x1f && rawBuffer[1] === 0x8b;
  const jsonText = (isGzipped ? gunzipSync(rawBuffer) : rawBuffer).toString('utf8');
  const collection = JSON.parse(jsonText) as RawFeatureCollection;

  console.log(`Building Supercluster tiles for ${collection.features.length} features...`);
  const { meta, byZoom, cityStats } = buildClusterDatasets(collection);

  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(
    path.join(outputDir, 'meta.json'),
    `${JSON.stringify(meta, null, 2)}\n`,
    'utf8',
  );
  await fs.writeFile(
    path.join(outputDir, 'cities.json'),
    `${JSON.stringify(cityStats, null, 2)}\n`,
    'utf8',
  );

  let totalBytes = 0;
  for (let z = CLUSTER_MIN_ZOOM; z <= CLUSTER_MAX_ZOOM; z++) {
    const filePath = path.join(outputDir, `z${z}.json`);
    const serialized = JSON.stringify(byZoom[z]);
    await fs.writeFile(filePath, serialized, 'utf8');
    const bytes = Buffer.byteLength(serialized, 'utf8');
    totalBytes += bytes;
    console.log(
      `  z${z}.json: ${byZoom[z].length.toString().padStart(5)} clusters (${(bytes / 1024).toFixed(1)} KB)`,
    );
  }

  console.log(
    `Done! ${meta.totalLocations} locations, ${meta.totalConnectors} connectors, total ${(totalBytes / 1024).toFixed(1)} KB across z${CLUSTER_MIN_ZOOM}..z${CLUSTER_MAX_ZOOM}.`,
  );
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(path.join('scripts', 'build-clusters.ts'));

if (isDirectExecution) {
  runCli().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
