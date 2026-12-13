import { M3eSnackbar } from '@m3e/react/snackbar';
import { M3eTheme, type M3eThemeElement } from '@m3e/react/theme';
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChargingMap,
  LIVE_STATION_MIN_ZOOM,
  type ChargingMapHandle,
  type MapCameraState,
  type MapViewportStats,
} from './components/ChargingMap.tsx';
import { MapControls } from './components/MapControls.tsx';
import { TopSearchAndFilters } from './components/TopSearchAndFilters.tsx';
import { formatPowerKwNl } from './lib/chargingStation.ts';
import { loadClusterMeta } from './lib/clusterClient.ts';
import {
  buildUpdatedMapUrl,
  parseInitialMapUrlState,
} from './lib/urlState.ts';
import { useUserLocation } from './lib/useUserLocation.ts';
import type {
  ClusterMeta,
  FilterState,
  StationSummary,
  ThemePreference,
} from './types/charging.ts';

const InfoPanel = lazy(() =>
  import('./components/InfoPanel.tsx').then((m) => ({ default: m.InfoPanel })),
);
const StationDetailSheet = lazy(() =>
  import('./components/StationDetailSheet.tsx').then((m) => ({
    default: m.StationDetailSheet,
  })),
);

const THEME_STORAGE_KEY = 'laadpaal-io-theme';

function loadInitialTheme(): ThemePreference {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'auto' || saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return 'auto';
}

function resolveIsDark(pref: ThemePreference): boolean {
  if (pref === 'dark') return true;
  if (pref === 'light') return false;
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

export function App() {
  const mapHandleRef = useRef<ChargingMapHandle | null>(null);
  const themeRef = useRef<M3eThemeElement | null>(null);

  const initialUrlState = useMemo(
    () =>
      parseInitialMapUrlState(
        typeof window !== 'undefined' ? window.location.search : '',
      ),
    [],
  );

  const initialZoom = initialUrlState.zoom ?? 8;

  const [themePreference, setThemePreference] =
    useState<ThemePreference>(loadInitialTheme);
  const [isDark, setIsDark] = useState<boolean>(() =>
    resolveIsDark(loadInitialTheme()),
  );
  const [filters, setFilters] = useState<FilterState>(initialUrlState.filters);
  const filtersRef = useRef<FilterState>(filters);
  filtersRef.current = filters;
  const cameraRef = useRef<MapCameraState | null>(
    initialUrlState.center
      ? {
          lat: initialUrlState.center[1],
          lon: initialUrlState.center[0],
          zoom: initialUrlState.zoom ?? 14,
        }
      : null,
  );
  const [selectedStation, setSelectedStation] = useState<StationSummary | null>(
    null,
  );
  const selectedStationIdRef = useRef<string | null>(
    initialUrlState.stationId ?? null,
  );
  const [hasSelectedStation, setHasSelectedStation] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [hasOpenedInfo, setHasOpenedInfo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [clusterMeta, setClusterMeta] = useState<ClusterMeta | null>(null);
  const [stats, setStats] = useState<MapViewportStats>({
    zoom: initialZoom,
    mode: initialZoom >= LIVE_STATION_MIN_ZOOM ? 'live' : 'clusters',
    hasData: false,
    visibleStations: 0,
    availableConnections: 0,
    totalConnections: 0,
    truncated: false,
    stale: false,
    fetchedAt: null,
  });

  useEffect(() => {
    void loadClusterMeta().then(setClusterMeta);
  }, []);

  useEffect(() => {
    setIsDark(resolveIsDark(themePreference));
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themePreference);
    } catch {
      // Ignore storage failures
    }

    if (themePreference !== 'auto') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setIsDark(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [themePreference]);

  const syncBrowserUrl = useCallback(
    (
      camera: MapCameraState,
      activeFilters: FilterState,
      stationId: string | null,
    ) => {
      if (typeof window === 'undefined') return;
      const nextUrl = buildUpdatedMapUrl(window.location.href, {
        lat: camera.lat,
        lon: camera.lon,
        zoom: camera.zoom,
        onlyAvailable: activeFilters.onlyAvailable,
        fastOnly: activeFilters.fastOnly,
        connectorType: activeFilters.connectorType,
        stationId,
      });
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        window.history.replaceState(null, '', nextUrl);
      }
    },
    [],
  );

  const handleCameraChange = useCallback(
    (camera: MapCameraState) => {
      cameraRef.current = camera;
      syncBrowserUrl(camera, filtersRef.current, selectedStationIdRef.current);
    },
    [syncBrowserUrl],
  );

  const handleFiltersChange = useCallback(
    (nextFilters: FilterState) => {
      setFilters(nextFilters);
      const camera =
        cameraRef.current ?? mapHandleRef.current?.getCamera() ?? null;
      if (camera) {
        cameraRef.current = camera;
        syncBrowserUrl(camera, nextFilters, selectedStationIdRef.current);
      }
    },
    [syncBrowserUrl],
  );

  const handleCycleTheme = useCallback(() => {
    setThemePreference((prev) =>
      prev === 'auto' ? 'light' : prev === 'light' ? 'dark' : 'auto',
    );
  }, []);

  const handleSelectStation = useCallback(
    (station: StationSummary | null) => {
      const nextId = station?.id ?? null;
      const prevId = selectedStationIdRef.current;
      selectedStationIdRef.current = nextId;
      setSelectedStation(station);
      if (station !== null) {
        setHasSelectedStation(true);
        setInfoOpen(false);
      }
      if (nextId !== prevId) {
        const camera =
          cameraRef.current ?? mapHandleRef.current?.getCamera() ?? null;
        if (camera) {
          cameraRef.current = camera;
          syncBrowserUrl(camera, filtersRef.current, nextId);
        }
      }
    },
    [syncBrowserUrl],
  );

  const handleToggleInfo = useCallback(() => {
    if (infoOpen) {
      setInfoOpen(false);
    } else {
      setHasOpenedInfo(true);
      handleSelectStation(null);
      setInfoOpen(true);
    }
  }, [infoOpen, handleSelectStation]);

  const handleNotify = useCallback((message: string) => {
    M3eSnackbar.open(message, true, { duration: 4500 });
  }, []);

  const handleShareStation = useCallback(
    async (station: StationSummary) => {
      if (typeof window === 'undefined') return;
      const camera = cameraRef.current ?? mapHandleRef.current?.getCamera();
      const shareZoom = Math.max(camera?.zoom ?? 16, 16);
      const relativeUrl = buildUpdatedMapUrl(window.location.href, {
        lat: station.lat,
        lon: station.lon,
        zoom: shareZoom,
        onlyAvailable: filtersRef.current.onlyAvailable,
        fastOnly: filtersRef.current.fastOnly,
        connectorType: filtersRef.current.connectorType,
        stationId: station.id,
      });
      const shareUrl = new URL(relativeUrl, window.location.origin).toString();

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function'
      ) {
        const powerLabel =
          station.maxPowerKw > 0 ? formatPowerKwNl(station.maxPowerKw) : null;
        const shareText = powerLabel
          ? `${station.address} (${station.operatorLabel}, ${powerLabel})`
          : `${station.address} (${station.operatorLabel})`;
        try {
          await navigator.share({
            title: `${station.address} — Laadpaal.io`,
            text: shareText,
            url: shareUrl,
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
        }
      }

      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard?.writeText
      ) {
        try {
          await navigator.clipboard.writeText(shareUrl);
          handleNotify('Link gekopieerd naar klembord.');
          return;
        } catch {
          // Fall through to error notification
        }
      }

      handleNotify('Kon de link niet delen of kopiëren.');
    },
    [handleNotify],
  );

  const handleCenterOnUserLocation = useCallback(
    (
      lat: number,
      lon: number,
      options: { minZoom?: number; duration: number },
    ) => {
      mapHandleRef.current?.centerOnLocation(lat, lon, options);
    },
    [],
  );

  const userLocation = useUserLocation({
    onCenter: handleCenterOnUserLocation,
    onNotify: handleNotify,
  });

  return (
    <M3eTheme
      ref={themeRef}
      color="#006B5E"
      scheme={themePreference}
      motion="expressive"
      strongFocus
    >
      <main className={`app-shell${isDark ? ' app-shell--dark' : ''}`}>
        <h1 className="sr-only">
          Laadpaal.io — Openbare laadpalen in Nederland met live beschikbaarheid
        </h1>

        <ChargingMap
          ref={mapHandleRef}
          isDark={isDark}
          filters={filters}
          selectedStationId={selectedStation?.id ?? null}
          userLocation={userLocation.location}
          initialCenter={initialUrlState.center}
          initialZoom={initialUrlState.zoom}
          initialStationId={initialUrlState.stationId}
          onSelectStation={handleSelectStation}
          onLoadingChange={setLoading}
          onViewportStatsChange={setStats}
          onCameraChange={handleCameraChange}
          onUserCameraMove={userLocation.handleUserCameraMove}
          onNotify={handleNotify}
        />

        <TopSearchAndFilters
          filters={filters}
          onFiltersChange={handleFiltersChange}
          themePreference={themePreference}
          onCycleTheme={handleCycleTheme}
          infoOpen={infoOpen}
          onToggleInfo={handleToggleInfo}
          onSelectLocation={(loc) => {
            handleSelectStation(null);
            setInfoOpen(false);
            userLocation.handleUserCameraMove();
            mapHandleRef.current?.flyTo(loc.lat, loc.lon, loc.zoom);
          }}
          isLiveMode={stats.mode === 'live'}
        />

        <MapControls
          stats={stats}
          clusterMeta={clusterMeta}
          loading={loading}
          locationMode={userLocation.mode}
          locatingManually={userLocation.isLocatingManually}
          onZoomIn={() => mapHandleRef.current?.zoomIn()}
          onZoomOut={() => mapHandleRef.current?.zoomOut()}
          onLocateMe={userLocation.handleLocateClick}
          onRefresh={() => mapHandleRef.current?.refreshLiveStations()}
        />

        <Suspense fallback={null}>
          {hasSelectedStation && (
            <StationDetailSheet
              station={selectedStation}
              onClose={() => handleSelectStation(null)}
              onRefresh={() => mapHandleRef.current?.refreshLiveStations()}
              onShare={(station) => void handleShareStation(station)}
            />
          )}
        </Suspense>

        <Suspense fallback={null}>
          {hasOpenedInfo && (
            <InfoPanel
              open={infoOpen}
              isLiveMode={stats.mode === 'live'}
              onClose={() => setInfoOpen(false)}
            />
          )}
        </Suspense>
      </main>
    </M3eTheme>
  );
}
