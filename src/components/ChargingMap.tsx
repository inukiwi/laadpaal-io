import {
  AttributionControl,
  LngLat,
  Map as MapLibreMap,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
  type MapMouseEvent,
  type MapStyleImageMissingEvent,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

setWorkerUrl(maplibreWorkerUrl);
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import type { BBox } from '../../shared/tileGrid.ts';
import {
  formatCompactCountNl,
  summarizeChargingStation,
} from '../lib/chargingStation.ts';
import {
  loadClustersForZoom,
  resolveClusterClickZoom,
  resolveClusterZoom,
} from '../lib/clusterClient.ts';
import {
  STATION_PIN_BOTTOM_PAD,
  buildClusterSpriteKey,
  buildStationSpriteKey,
  getClusterTier,
  renderMapSpriteById,
} from '../lib/mapMarkerSprites.ts';
import {
  type MapOverlayPalette,
  getMapStyle,
  getPaletteFingerprint,
  readM3eOverlayPalette,
} from '../lib/mapStyles.ts';
import {
  NL_DEFAULT_CENTER,
  NL_DEFAULT_ZOOM,
  NL_MAX_ZOOM,
  computeNlMinZoom,
  constrainNetherlandsCamera,
} from '../lib/nlMapBounds.ts';
import { RateLimitExceededError } from '../lib/rateLimiter.ts';
import { defaultTileClient } from '../lib/tileClient.ts';
import {
  buildUserLocationGeoJson,
  type UserLocationFix,
} from '../lib/userLocation.ts';
import type {
  ChargePointFeature,
  ClusterPoint,
  FilterState,
  StationSummary,
} from '../types/charging.ts';

/**
 * MapLibre renders 512px vector tiles (vs Leaflet's 256px), so MapLibre zoom 13.5
 * roughly matches Leaflet zoom 14.5 (~4–6 z13 DOT-NL tiles per desktop viewport).
 */
export const LIVE_STATION_MIN_ZOOM = 13.5;

const CLUSTERS_SOURCE_ID = 'ndw-clusters';
const STATIONS_SOURCE_ID = 'ndw-stations';
const USER_LOCATION_SOURCE_ID = 'user-location';

const CLUSTERS_SYMBOL_LAYER = 'ndw-clusters-symbol';
const STATIONS_SYMBOL_LAYER = 'ndw-stations-symbol';
const USER_ACCURACY_FILL_LAYER = 'user-location-accuracy-fill';
const USER_ACCURACY_STROKE_LAYER = 'user-location-accuracy-stroke';
const USER_HALO_LAYER = 'user-location-halo';
const USER_DOT_LAYER = 'user-location-dot';

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

export interface MapViewportStats {
  zoom: number;
  mode: 'clusters' | 'live';
  hasData: boolean;
  visibleStations: number;
  availableConnections: number;
  totalConnections: number;
  truncated: boolean;
  stale: boolean;
  fetchedAt: string | null;
}

export interface MapCameraState {
  lat: number;
  lon: number;
  zoom: number;
}

export interface ChargingMapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  flyTo: (lat: number, lon: number, zoom?: number) => void;
  centerOnLocation: (
    lat: number,
    lon: number,
    options?: { minZoom?: number; duration?: number },
  ) => void;
  refreshLiveStations: () => void;
  getCamera: () => MapCameraState | null;
}

interface ChargingMapProps {
  isDark: boolean;
  filters: FilterState;
  selectedStationId: string | null;
  userLocation?: UserLocationFix | null;
  initialCenter?: [number, number];
  initialZoom?: number;
  initialStationId?: string;
  onSelectStation: (station: StationSummary | null) => void;
  onLoadingChange: (loading: boolean) => void;
  onViewportStatsChange: (stats: MapViewportStats) => void;
  onCameraChange?: (camera: MapCameraState) => void;
  onUserCameraMove?: () => void;
  onNotify: (message: string) => void;
}

function getMapBbox(map: MapLibreMap): BBox {
  const bounds = map.getBounds();
  return [
    bounds.getWest(),
    bounds.getSouth(),
    bounds.getEast(),
    bounds.getNorth(),
  ];
}

function buildClusterGeoJson(clusters: ClusterPoint[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: clusters.map((cluster, idx) => {
      const label = formatCompactCountNl(cluster.locationCount);
      const tier = getClusterTier(cluster.locationCount);
      return {
        type: 'Feature',
        id: idx,
        geometry: {
          type: 'Point',
          coordinates: [cluster.lon, cluster.lat],
        },
        properties: {
          locationCount: cluster.locationCount,
          connectorCount: cluster.connectorCount,
          fastDcCount: cluster.fastDcCount,
          expansionZoom: cluster.expansionZoom,
          label,
          iconId: buildClusterSpriteKey(tier, label),
          sortKey: cluster.locationCount,
        },
      };
    }),
  };
}

function buildStationGeoJson(
  summaries: StationSummary[],
  selectedId: string | null,
  showRatio: boolean,
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: summaries.map((summary) => {
      let countLabel: string;
      if (summary.status === 'unknown') {
        countLabel = '?';
      } else if (showRatio && summary.totalCount > 0) {
        countLabel = `${summary.availableCount}/${summary.totalCount}`;
      } else {
        countLabel = String(summary.availableCount);
      }

      const isSelected = summary.id === selectedId;
      const iconId = buildStationSpriteKey(
        summary.status,
        summary.hasFastDc,
        isSelected,
        countLabel,
      );

      return {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [summary.lon, summary.lat],
        },
        properties: {
          id: summary.id,
          status: summary.status,
          hasFastDc: summary.hasFastDc ? 1 : 0,
          isSelected: isSelected ? 1 : 0,
          label: countLabel,
          iconId,
          sortKey: isSelected
            ? 4
            : summary.status === 'available'
              ? summary.hasFastDc
                ? 3
                : 2
              : summary.status === 'occupied'
                ? 1
                : 0,
        },
      };
    }),
  };
}

function collectIconIds(geojson: GeoJSON.FeatureCollection): Set<string> {
  const ids = new Set<string>();
  for (const feature of geojson.features) {
    const iconId = feature.properties?.iconId;
    if (typeof iconId === 'string' && iconId.length > 0) {
      ids.add(iconId);
    }
  }
  return ids;
}

export const ChargingMap = forwardRef<ChargingMapHandle, ChargingMapProps>(
  function ChargingMap(
    {
      isDark,
      filters,
      selectedStationId,
      userLocation,
      initialCenter,
      initialZoom,
      initialStationId,
      onSelectStation,
      onLoadingChange,
      onViewportStatsChange,
      onCameraChange,
      onUserCameraMove,
      onNotify,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<MapLibreMap | null>(null);

    const clusterDataRef = useRef<GeoJSON.FeatureCollection>(EMPTY_FC);
    const hasClusterDataRef = useRef(false);
    const stationDataRef = useRef<GeoJSON.FeatureCollection>(EMPTY_FC);
    const userLocationRef = useRef<UserLocationFix | null>(userLocation ?? null);
    const summariesByIdRef = useRef<Map<string, StationSummary>>(new Map());
    const rawFeaturesRef = useRef<ChargePointFeature[]>([]);

    const paletteRef = useRef<MapOverlayPalette>(
      readM3eOverlayPalette(null, isDark),
    );
    const paletteFingerprintRef = useRef<string>(
      getPaletteFingerprint(paletteRef.current),
    );

    const liveMetaRef = useRef<{
      truncated: boolean;
      stale: boolean;
      fetchedAt: string | null;
    }>({ truncated: false, stale: false, fetchedAt: null });

    const abortRef = useRef<AbortController | null>(null);
    const debounceRef = useRef<number | null>(null);
    const appliedDarkRef = useRef<boolean>(isDark);
    const isDarkRef = useRef<boolean>(isDark);
    isDarkRef.current = isDark;

    const filtersRef = useRef(filters);
    filtersRef.current = filters;
    const selectedIdRef = useRef(selectedStationId);
    selectedIdRef.current = selectedStationId;

    const initialCenterRef = useRef(initialCenter);
    const initialZoomRef = useRef(initialZoom);
    const pendingInitialStationIdRef = useRef<string | null>(
      initialStationId ?? null,
    );

    const callbacksRef = useRef({
      onSelectStation,
      onLoadingChange,
      onViewportStatsChange,
      onCameraChange,
      onUserCameraMove,
      onNotify,
    });
    callbacksRef.current = {
      onSelectStation,
      onLoadingChange,
      onViewportStatsChange,
      onCameraChange,
      onUserCameraMove,
      onNotify,
    };

    const registerSprite = useCallback(
      (
        map: MapLibreMap,
        id: string,
        palette: MapOverlayPalette,
        replaceExisting = false,
      ) => {
        const exists = map.hasImage(id);
        if (exists && !replaceExisting) return;

        const rendered = renderMapSpriteById(id, palette);
        if (!rendered) return;

        if (exists) {
          map.removeImage(id);
        }
        map.addImage(
          id,
          {
            width: rendered.width,
            height: rendered.height,
            data: rendered.data,
          },
          { pixelRatio: rendered.pixelRatio },
        );
      },
      [],
    );

    const ensureSpritesForData = useCallback(
      (
        map: MapLibreMap,
        data: GeoJSON.FeatureCollection,
        replaceExisting = false,
      ) => {
        const palette = paletteRef.current;
        for (const iconId of collectIconIds(data)) {
          registerSprite(map, iconId, palette, replaceExisting);
        }
      },
      [registerSprite],
    );

    const applyUserLocationPalette = useCallback(
      (map: MapLibreMap, palette: MapOverlayPalette) => {
        const dotFill = palette.tertiary;
        const dotStroke = palette.isDark
          ? palette.surfaceContainerLow
          : palette.surfaceContainerLowest;
        if (map.getLayer(USER_ACCURACY_FILL_LAYER)) {
          map.setPaintProperty(USER_ACCURACY_FILL_LAYER, 'fill-color', dotFill);
          map.setPaintProperty(
            USER_ACCURACY_FILL_LAYER,
            'fill-opacity',
            palette.isDark ? 0.18 : 0.14,
          );
        }
        if (map.getLayer(USER_ACCURACY_STROKE_LAYER)) {
          map.setPaintProperty(USER_ACCURACY_STROKE_LAYER, 'line-color', dotFill);
          map.setPaintProperty(
            USER_ACCURACY_STROKE_LAYER,
            'line-opacity',
            palette.isDark ? 0.45 : 0.35,
          );
        }
        if (map.getLayer(USER_HALO_LAYER)) {
          map.setPaintProperty(USER_HALO_LAYER, 'circle-color', dotFill);
          map.setPaintProperty(
            USER_HALO_LAYER,
            'circle-opacity',
            palette.isDark ? 0.28 : 0.2,
          );
        }
        if (map.getLayer(USER_DOT_LAYER)) {
          map.setPaintProperty(USER_DOT_LAYER, 'circle-color', dotFill);
          map.setPaintProperty(USER_DOT_LAYER, 'circle-stroke-color', dotStroke);
        }
      },
      [],
    );

    const refreshOverlayTheme = useCallback(
      (map: MapLibreMap, force = false) => {
        const nextPalette = readM3eOverlayPalette(
          containerRef.current,
          isDarkRef.current,
        );
        const nextFingerprint = getPaletteFingerprint(nextPalette);
        if (!force && nextFingerprint === paletteFingerprintRef.current) {
          return;
        }

        paletteRef.current = nextPalette;
        paletteFingerprintRef.current = nextFingerprint;

        applyUserLocationPalette(map, nextPalette);
        ensureSpritesForData(map, clusterDataRef.current, true);
        ensureSpritesForData(map, stationDataRef.current, true);
        map.triggerRepaint();
      },
      [applyUserLocationPalette, ensureSpritesForData],
    );

    const ensureOverlayLayers = useCallback(
      (map: MapLibreMap) => {
        const palette = readM3eOverlayPalette(
          containerRef.current,
          isDarkRef.current,
        );
        paletteRef.current = palette;
        paletteFingerprintRef.current = getPaletteFingerprint(palette);

        ensureSpritesForData(map, clusterDataRef.current, true);
        ensureSpritesForData(map, stationDataRef.current, true);

        if (!map.getSource(CLUSTERS_SOURCE_ID)) {
          map.addSource(CLUSTERS_SOURCE_ID, {
            type: 'geojson',
            data: clusterDataRef.current,
          });
        }

        if (!map.getSource(STATIONS_SOURCE_ID)) {
          map.addSource(STATIONS_SOURCE_ID, {
            type: 'geojson',
            data: stationDataRef.current,
          });
        }

        if (!map.getSource(USER_LOCATION_SOURCE_ID)) {
          map.addSource(USER_LOCATION_SOURCE_ID, {
            type: 'geojson',
            data: buildUserLocationGeoJson(userLocationRef.current),
          });
        }

        if (!map.getLayer(USER_ACCURACY_FILL_LAYER)) {
          map.addLayer({
            id: USER_ACCURACY_FILL_LAYER,
            type: 'fill',
            source: USER_LOCATION_SOURCE_ID,
            filter: ['==', ['geometry-type'], 'Polygon'],
            paint: {
              'fill-color': palette.tertiary,
              'fill-opacity': palette.isDark ? 0.18 : 0.14,
            },
          });
        }

        if (!map.getLayer(USER_ACCURACY_STROKE_LAYER)) {
          map.addLayer({
            id: USER_ACCURACY_STROKE_LAYER,
            type: 'line',
            source: USER_LOCATION_SOURCE_ID,
            filter: ['==', ['geometry-type'], 'Polygon'],
            paint: {
              'line-color': palette.tertiary,
              'line-opacity': palette.isDark ? 0.45 : 0.35,
              'line-width': 1.5,
            },
          });
        }

        if (!map.getLayer(USER_HALO_LAYER)) {
          map.addLayer({
            id: USER_HALO_LAYER,
            type: 'circle',
            source: USER_LOCATION_SOURCE_ID,
            filter: ['==', ['geometry-type'], 'Point'],
            paint: {
              'circle-radius': 17,
              'circle-color': palette.tertiary,
              'circle-opacity': palette.isDark ? 0.28 : 0.2,
            },
          });
        }

        if (!map.getLayer(USER_DOT_LAYER)) {
          map.addLayer({
            id: USER_DOT_LAYER,
            type: 'circle',
            source: USER_LOCATION_SOURCE_ID,
            filter: ['==', ['geometry-type'], 'Point'],
            paint: {
              'circle-radius': 7,
              'circle-color': palette.tertiary,
              'circle-stroke-width': 3,
              'circle-stroke-color': palette.isDark
                ? palette.surfaceContainerLow
                : palette.surfaceContainerLowest,
            },
          });
        }

        if (!map.getLayer(CLUSTERS_SYMBOL_LAYER)) {
          map.addLayer({
            id: CLUSTERS_SYMBOL_LAYER,
            type: 'symbol',
            source: CLUSTERS_SOURCE_ID,
            layout: {
              'symbol-sort-key': ['get', 'sortKey'],
              'icon-image': ['get', 'iconId'],
              'icon-size': 1,
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            },
          });
        }

        if (!map.getLayer(STATIONS_SYMBOL_LAYER)) {
          map.addLayer({
            id: STATIONS_SYMBOL_LAYER,
            type: 'symbol',
            source: STATIONS_SOURCE_ID,
            layout: {
              'symbol-sort-key': ['get', 'sortKey'],
              'icon-image': ['get', 'iconId'],
              'icon-size': 1,
              'icon-anchor': 'bottom',
              'icon-offset': [0, STATION_PIN_BOTTOM_PAD],
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            },
          });
        }
      },
      [ensureSpritesForData],
    );

    const updateSourceData = useCallback(
      (sourceId: string, data: GeoJSON.FeatureCollection) => {
        const map = mapRef.current;
        if (!map) return;
        if (sourceId === CLUSTERS_SOURCE_ID || sourceId === STATIONS_SOURCE_ID) {
          ensureSpritesForData(map, data, false);
        }
        const source = map.getSource(sourceId) as GeoJSONSource | undefined;
        source?.setData(data);
      },
      [ensureSpritesForData],
    );

    const renderLiveStations = useCallback(() => {
      const map = mapRef.current;
      if (!map) return;

      const zoom = map.getZoom();
      if (zoom < LIVE_STATION_MIN_ZOOM) return;
      if (liveMetaRef.current.fetchedAt === null) return;

      const bounds = map.getBounds();
      const padLon = (bounds.getEast() - bounds.getWest()) * 0.1;
      const padLat = (bounds.getNorth() - bounds.getSouth()) * 0.1;
      const minLon = bounds.getWest() - padLon;
      const maxLon = bounds.getEast() + padLon;
      const minLat = bounds.getSouth() - padLat;
      const maxLat = bounds.getNorth() + padLat;

      const showRatio = zoom >= 15.5;
      const activeFilters = filtersRef.current;
      const selectedId = selectedIdRef.current;

      const summaries: StationSummary[] = [];
      const nextById = new Map<string, StationSummary>();
      let availableConnections = 0;
      let totalConnections = 0;

      for (const feature of rawFeaturesRef.current) {
        const [lon, lat] = feature.geometry.coordinates;
        if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) {
          continue;
        }

        const summary = summarizeChargingStation(feature, activeFilters);
        if (!summary.matchesFilter) continue;

        summaries.push(summary);
        nextById.set(summary.id, summary);
        availableConnections += summary.availableCount;
        totalConnections += summary.totalCount;
      }

      summariesByIdRef.current = nextById;
      const geojson = buildStationGeoJson(summaries, selectedId, showRatio);
      stationDataRef.current = geojson;
      updateSourceData(STATIONS_SOURCE_ID, geojson);

      if (selectedId) {
        const updatedSelected = nextById.get(selectedId);
        if (updatedSelected) {
          callbacksRef.current.onSelectStation(updatedSelected);
        }
      } else if (pendingInitialStationIdRef.current) {
        const pendingId = pendingInitialStationIdRef.current;
        pendingInitialStationIdRef.current = null;
        const initialSelected = nextById.get(pendingId);
        if (initialSelected) {
          callbacksRef.current.onSelectStation(initialSelected);
        } else {
          for (const feature of rawFeaturesRef.current) {
            const summary = summarizeChargingStation(feature, activeFilters);
            if (summary.id === pendingId) {
              callbacksRef.current.onSelectStation(summary);
              break;
            }
          }
        }
      }

      callbacksRef.current.onViewportStatsChange({
        zoom,
        mode: 'live',
        hasData: true,
        visibleStations: summaries.length,
        availableConnections,
        totalConnections,
        truncated: liveMetaRef.current.truncated,
        stale: liveMetaRef.current.stale,
        fetchedAt: liveMetaRef.current.fetchedAt,
      });
    }, [updateSourceData]);

    const syncViewport = useCallback(
      async (bypassCache = false) => {
        const map = mapRef.current;
        if (!map) return;

        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        const zoom = map.getZoom();
        const bbox = getMapBbox(map);

        if (zoom < LIVE_STATION_MIN_ZOOM) {
          liveMetaRef.current = { truncated: false, stale: false, fetchedAt: null };
          if (rawFeaturesRef.current.length > 0) {
            rawFeaturesRef.current = [];
            summariesByIdRef.current.clear();
            stationDataRef.current = EMPTY_FC;
            updateSourceData(STATIONS_SOURCE_ID, EMPTY_FC);
          }

          callbacksRef.current.onLoadingChange(true);
          if (!hasClusterDataRef.current) {
            callbacksRef.current.onViewportStatsChange({
              zoom,
              mode: 'clusters',
              hasData: false,
              visibleStations: 0,
              availableConnections: 0,
              totalConnections: 0,
              truncated: false,
              stale: false,
              fetchedAt: null,
            });
          }
          try {
            const clusterZoom = resolveClusterZoom(zoom);
            const clusters = await loadClustersForZoom(clusterZoom, bbox);
            if (controller.signal.aborted) return;

            const geojson = buildClusterGeoJson(clusters);
            clusterDataRef.current = geojson;
            hasClusterDataRef.current = true;
            updateSourceData(CLUSTERS_SOURCE_ID, geojson);

            callbacksRef.current.onViewportStatsChange({
              zoom,
              mode: 'clusters',
              hasData: true,
              visibleStations: 0,
              availableConnections: 0,
              totalConnections: 0,
              truncated: false,
              stale: false,
              fetchedAt: null,
            });
          } catch (err) {
            if (!controller.signal.aborted) {
              callbacksRef.current.onNotify(
                err instanceof Error
                  ? err.message
                  : 'Kon geclusterde laadpalen niet laden.',
              );
            }
          } finally {
            if (!controller.signal.aborted) {
              callbacksRef.current.onLoadingChange(false);
            }
          }
          return;
        }

        // Live station mode (zoom >= 13.5)
        hasClusterDataRef.current = false;
        if (clusterDataRef.current.features.length > 0) {
          clusterDataRef.current = EMPTY_FC;
          updateSourceData(CLUSTERS_SOURCE_ID, EMPTY_FC);
        }

        callbacksRef.current.onLoadingChange(true);
        if (liveMetaRef.current.fetchedAt === null) {
          callbacksRef.current.onViewportStatsChange({
            zoom,
            mode: 'live',
            hasData: false,
            visibleStations: 0,
            availableConnections: 0,
            totalConnections: 0,
            truncated: false,
            stale: false,
            fetchedAt: null,
          });
        }
        try {
          const result = await defaultTileClient.loadStationsInBounds(bbox, {
            signal: controller.signal,
            bypassCache,
          });
          if (controller.signal.aborted) return;

          rawFeaturesRef.current = result.features;
          liveMetaRef.current = {
            truncated: result.truncated,
            stale: result.stale,
            fetchedAt: result.fetchedAt,
          };

          renderLiveStations();

          if (result.stale) {
            callbacksRef.current.onNotify(
              'NDW is tijdelijk druk — recente gecachete beschikbaarheid wordt getoond.',
            );
          } else if (result.truncated) {
            callbacksRef.current.onNotify(
              'Zeer druk gebied: zoom verder in om alle laadpalen te zien.',
            );
          }
        } catch (err) {
          if (controller.signal.aborted) return;
          if (err instanceof RateLimitExceededError) {
            callbacksRef.current.onNotify(err.message);
          } else {
            callbacksRef.current.onNotify(
              err instanceof Error
                ? err.message
                : 'Kon live laadpalen niet ophalen van DOT-NL.',
            );
          }
        } finally {
          if (!controller.signal.aborted) {
            callbacksRef.current.onLoadingChange(false);
          }
        }
      },
      [renderLiveStations, updateSourceData],
    );

    useEffect(() => {
      if (!containerRef.current || mapRef.current) return;

      const containerEl = containerRef.current;
      const getViewportSize = () => ({
        width: containerEl.clientWidth,
        height: containerEl.clientHeight,
      });
      const initialViewport = getViewportSize();
      const initialMinZoom = computeNlMinZoom(
        initialViewport.width,
        initialViewport.height,
      );
      const requestedCenter = initialCenterRef.current ?? NL_DEFAULT_CENTER;
      const requestedZoom =
        initialZoomRef.current ?? Math.max(NL_DEFAULT_ZOOM, initialMinZoom);
      const constrainedInitial = constrainNetherlandsCamera(
        requestedCenter[0],
        requestedCenter[1],
        requestedZoom,
        initialViewport.width,
        initialViewport.height,
      );

      const map = new MapLibreMap({
        container: containerEl,
        style: getMapStyle(isDarkRef.current),
        center: [constrainedInitial.lng, constrainedInitial.lat],
        zoom: constrainedInitial.zoom,
        minZoom: initialMinZoom,
        maxZoom: NL_MAX_ZOOM,
        renderWorldCopies: false,
        transformConstrain: (lngLat, zoom) => {
          const { width, height } = getViewportSize();
          const constrained = constrainNetherlandsCamera(
            lngLat.lng,
            lngLat.lat,
            zoom,
            width,
            height,
          );
          return {
            center: new LngLat(constrained.lng, constrained.lat),
            zoom: constrained.zoom,
          };
        },
        attributionControl: false,
      });

      map.addControl(
        new AttributionControl({
          compact: true,
          customAttribution:
            'Data: <a href="https://www.ndw.nu/" target="_blank" rel="noreferrer">NDW DOT-NL</a>',
        }),
        'bottom-right',
      );

      mapRef.current = map;
      appliedDarkRef.current = isDarkRef.current;

      let rafThemeSyncId: number | null = null;
      let isDisposed = false;

      const scheduleSync = () => {
        if (debounceRef.current !== null) {
          window.clearTimeout(debounceRef.current);
        }
        debounceRef.current = window.setTimeout(() => {
          void syncViewport(false);
        }, 250);
      };

      const onStyleLoad = () => {
        ensureOverlayLayers(map);
        if (rafThemeSyncId !== null) {
          window.cancelAnimationFrame(rafThemeSyncId);
        }
        rafThemeSyncId = window.requestAnimationFrame(() => {
          rafThemeSyncId = null;
          if (!isDisposed) {
            refreshOverlayTheme(map, false);
          }
        });
      };

      const onStyleImageMissing = (event: MapStyleImageMissingEvent) => {
        registerSprite(map, event.id, paletteRef.current, false);
      };

      const onClusterClick = (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        if (!feature || feature.geometry.type !== 'Point') return;
        const [lon, lat] = feature.geometry.coordinates;
        const targetZoom = resolveClusterClickZoom(
          map.getZoom(),
          LIVE_STATION_MIN_ZOOM,
        );
        callbacksRef.current.onUserCameraMove?.();
        map.flyTo({ center: [lon, lat], zoom: targetZoom, duration: 550 });
      };

      const onStationClick = (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        const id = feature?.properties?.id;
        if (typeof id !== 'string') return;
        const summary = summariesByIdRef.current.get(id);
        if (summary) {
          callbacksRef.current.onSelectStation(summary);
        }
      };

      const setPointer = () => {
        map.getCanvas().style.cursor = 'pointer';
      };
      const clearPointer = () => {
        map.getCanvas().style.cursor = '';
      };

      const onResize = () => {
        const { width, height } = getViewportSize();
        const nextMinZoom = computeNlMinZoom(width, height);
        if (Math.abs(map.getMinZoom() - nextMinZoom) > 1e-4) {
          map.setMinZoom(nextMinZoom);
        }
      };

      map.on('style.load', onStyleLoad);
      map.on('styleimagemissing', onStyleImageMissing);
      map.on('resize', onResize);
      map.on('load', () => {
        ensureOverlayLayers(map);
        void syncViewport(false);
      });
      const emitCameraChange = () => {
        const center = map.getCenter();
        callbacksRef.current.onCameraChange?.({
          lat: center.lat,
          lon: center.lng,
          zoom: map.getZoom(),
        });
      };
      const onMoveOrZoomEnd = () => {
        scheduleSync();
        emitCameraChange();
      };
      map.on('movestart', (event) => {
        if (event.originalEvent) {
          callbacksRef.current.onUserCameraMove?.();
        }
      });
      map.on('moveend', onMoveOrZoomEnd);
      map.on('zoomend', onMoveOrZoomEnd);

      map.on('click', CLUSTERS_SYMBOL_LAYER, onClusterClick);
      map.on('click', STATIONS_SYMBOL_LAYER, onStationClick);
      map.on('click', (event: MapMouseEvent) => {
        const interactiveLayers = [
          CLUSTERS_SYMBOL_LAYER,
          STATIONS_SYMBOL_LAYER,
        ].filter((layerId) => Boolean(map.getLayer(layerId)));
        const hits =
          interactiveLayers.length > 0
            ? map.queryRenderedFeatures(event.point, {
                layers: interactiveLayers,
              })
            : [];
        if (hits.length === 0) {
          callbacksRef.current.onSelectStation(null);
        }
      });

      map.on('mouseenter', CLUSTERS_SYMBOL_LAYER, setPointer);
      map.on('mouseleave', CLUSTERS_SYMBOL_LAYER, clearPointer);
      map.on('mouseenter', STATIONS_SYMBOL_LAYER, setPointer);
      map.on('mouseleave', STATIONS_SYMBOL_LAYER, clearPointer);

      // Re-render marker sprites whenever <M3eTheme> updates its dynamic color tokens
      const themeEl = containerEl.closest('m3e-theme');
      const onThemeChange = () => {
        if (!isDisposed && map.isStyleLoaded()) {
          refreshOverlayTheme(map, false);
        }
      };
      themeEl?.addEventListener('change', onThemeChange);

      // Re-render sprites once Roboto Flex finishes loading so marker typography matches M3E
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          if (!isDisposed && map.isStyleLoaded()) {
            refreshOverlayTheme(map, true);
          }
        });
      }

      return () => {
        isDisposed = true;
        themeEl?.removeEventListener('change', onThemeChange);
        if (rafThemeSyncId !== null) {
          window.cancelAnimationFrame(rafThemeSyncId);
        }
        if (debounceRef.current !== null) {
          window.clearTimeout(debounceRef.current);
        }
        abortRef.current?.abort();
        map.remove();
        mapRef.current = null;
        summariesByIdRef.current.clear();
      };
    }, [ensureOverlayLayers, refreshOverlayTheme, registerSprite, syncViewport]);

    // Switch between light and dark smoothly when theme changes
    useEffect(() => {
      const map = mapRef.current;
      if (!map || appliedDarkRef.current === isDark) return;
      appliedDarkRef.current = isDark;
      map.setStyle(getMapStyle(isDark));
    }, [isDark]);

    // Re-render visible stations immediately when filters or selected station change
    useEffect(() => {
      renderLiveStations();
    }, [filters, selectedStationId, renderLiveStations]);

    // Sync user location dot and accuracy circle whenever live fix changes
    useEffect(() => {
      userLocationRef.current = userLocation ?? null;
      updateSourceData(
        USER_LOCATION_SOURCE_ID,
        buildUserLocationGeoJson(userLocationRef.current),
      );
    }, [userLocation, updateSourceData]);

    useImperativeHandle(
      ref,
      () => ({
        zoomIn() {
          mapRef.current?.zoomIn({ duration: 250 });
        },
        zoomOut() {
          mapRef.current?.zoomOut({ duration: 250 });
        },
        flyTo(lat: number, lon: number, zoom = 14.5) {
          const targetZoom = zoom >= 16 ? 15.5 : Math.max(zoom, 14);
          mapRef.current?.flyTo({
            center: [lon, lat],
            zoom: targetZoom,
            duration: 750,
          });
        },
        centerOnLocation(
          lat: number,
          lon: number,
          options?: { minZoom?: number; duration?: number },
        ) {
          const map = mapRef.current;
          if (!map) return;
          if (options?.minZoom !== undefined) {
            map.flyTo({
              center: [lon, lat],
              zoom: Math.max(map.getZoom(), options.minZoom),
              duration: options.duration ?? 750,
            });
          } else {
            map.easeTo({
              center: [lon, lat],
              duration: options?.duration ?? 400,
            });
          }
        },
        refreshLiveStations() {
          void syncViewport(true);
        },
        getCamera() {
          const map = mapRef.current;
          if (!map) return null;
          const center = map.getCenter();
          return {
            lat: center.lat,
            lon: center.lng,
            zoom: map.getZoom(),
          };
        },
      }),
      [syncViewport],
    );

    return (
      <div
        ref={containerRef}
        className="map-viewport"
        role="region"
        aria-label="Kaart met openbare laadpalen in Nederland"
      />
    );
  },
);
