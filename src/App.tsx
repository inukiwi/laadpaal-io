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
import { loadClusterMeta } from './lib/clusterClient.ts';
import {
  buildUpdatedMapUrl,
  parseInitialMapUrlState,
} from './lib/urlState.ts';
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
    (camera: MapCameraState, activeFilters: FilterState) => {
      if (typeof window === 'undefined') return;
      const nextUrl = buildUpdatedMapUrl(window.location.href, {
        lat: camera.lat,
        lon: camera.lon,
        zoom: camera.zoom,
        onlyAvailable: activeFilters.onlyAvailable,
        fastOnly: activeFilters.fastOnly,
        connectorType: activeFilters.connectorType,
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
      syncBrowserUrl(camera, filtersRef.current);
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
        syncBrowserUrl(camera, nextFilters);
      }
    },
    [syncBrowserUrl],
  );

  const handleCycleTheme = useCallback(() => {
    setThemePreference((prev) =>
      prev === 'auto' ? 'light' : prev === 'light' ? 'dark' : 'auto',
    );
  }, []);

  const handleSelectStation = useCallback((station: StationSummary | null) => {
    setSelectedStation(station);
    if (station !== null) {
      setHasSelectedStation(true);
      setInfoOpen(false);
    }
  }, []);

  const handleToggleInfo = useCallback(() => {
    if (infoOpen) {
      setInfoOpen(false);
    } else {
      setHasOpenedInfo(true);
      setSelectedStation(null);
      setInfoOpen(true);
    }
  }, [infoOpen]);

  const handleNotify = useCallback((message: string) => {
    M3eSnackbar.open(message, true, { duration: 4500 });
  }, []);

  const handleLocateMe = useCallback(() => {
    if (!('geolocation' in navigator)) {
      handleNotify('Locatiebepaling wordt niet ondersteund door deze browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapHandleRef.current?.showUserLocation(
          pos.coords.latitude,
          pos.coords.longitude,
        );
      },
      () => {
        handleNotify('Kon je huidige locatie niet ophalen.');
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }, [handleNotify]);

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
          initialCenter={initialUrlState.center}
          initialZoom={initialUrlState.zoom}
          onSelectStation={handleSelectStation}
          onLoadingChange={setLoading}
          onViewportStatsChange={setStats}
          onCameraChange={handleCameraChange}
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
            setSelectedStation(null);
            setInfoOpen(false);
            mapHandleRef.current?.flyTo(loc.lat, loc.lon, loc.zoom);
          }}
          isLiveMode={stats.mode === 'live'}
        />

        <MapControls
          stats={stats}
          clusterMeta={clusterMeta}
          loading={loading}
          onZoomIn={() => mapHandleRef.current?.zoomIn()}
          onZoomOut={() => mapHandleRef.current?.zoomOut()}
          onLocateMe={handleLocateMe}
          onRefresh={() => mapHandleRef.current?.refreshLiveStations()}
        />

        <Suspense fallback={null}>
          {hasSelectedStation && (
            <StationDetailSheet
              station={selectedStation}
              onClose={() => setSelectedStation(null)}
              onRefresh={() => mapHandleRef.current?.refreshLiveStations()}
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
