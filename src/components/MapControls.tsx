import { M3eCard } from '@m3e/react/card';
import { M3eFab } from '@m3e/react/fab';
import { M3eIconButton } from '@m3e/react/icon-button';
import { M3eLoadingIndicator } from '@m3e/react/loading-indicator';
import { M3eToolbar } from '@m3e/react/toolbar';
import { AppIcon } from '../icons.tsx';
import { formatRelativeTimeNl } from '../lib/chargingStation.ts';
import { useIsCompactViewport } from '../lib/useIsCompactViewport.ts';
import type { ClusterMeta } from '../types/charging.ts';
import type { MapViewportStats } from './ChargingMap.tsx';

interface MapControlsProps {
  stats: MapViewportStats;
  clusterMeta: ClusterMeta | null;
  loading: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocateMe: () => void;
  onRefresh: () => void;
}

export function MapControls({
  stats,
  clusterMeta,
  loading,
  onZoomIn,
  onZoomOut,
  onLocateMe,
  onRefresh,
}: MapControlsProps) {
  const isCompact = useIsCompactViewport();

  const isLoadingWithoutData = loading && !stats.hasData;

  const fullStatusText = isLoadingWithoutData
    ? 'Gegevens worden geladen…'
    : stats.mode === 'clusters'
      ? clusterMeta
        ? `${clusterMeta.totalLocations.toLocaleString('nl-NL')} laadlocaties in NL • Zoom in voor live beschikbaarheid`
        : 'Zoom verder in om live beschikbaarheid per laadpaal te bekijken'
      : stats.visibleStations === 0
        ? 'Geen laadpalen in beeld met huidige filters'
        : `${stats.visibleStations.toLocaleString('nl-NL')} locaties • ${stats.availableConnections.toLocaleString('nl-NL')} van ${stats.totalConnections.toLocaleString('nl-NL')} vrij`;

  const statusText = isLoadingWithoutData
    ? 'Gegevens worden geladen…'
    : !isCompact
      ? fullStatusText
      : stats.mode === 'clusters'
        ? clusterMeta
          ? `${clusterMeta.totalLocations.toLocaleString('nl-NL')} laadlocaties • Zoom in`
          : 'Zoom in voor live beschikbaarheid'
        : stats.visibleStations === 0
          ? 'Geen laadpalen met deze filters'
          : `${stats.visibleStations.toLocaleString('nl-NL')} locaties • ${stats.availableConnections.toLocaleString('nl-NL')}/${stats.totalConnections.toLocaleString('nl-NL')} vrij`;

  return (
    <>
      <div className="overlay-controls">
        {loading && (
          <M3eLoadingIndicator
            variant="contained"
            aria-label="Laadpalen worden geladen"
          />
        )}

        <M3eToolbar variant="standard" shape="rounded" vertical>
          <M3eIconButton
            aria-label="Inzoomen"
            title="Inzoomen"
            onClick={onZoomIn}
          >
            <AppIcon name="add" />
          </M3eIconButton>
          <M3eIconButton
            aria-label="Uitzoomen"
            title="Uitzoomen"
            onClick={onZoomOut}
          >
            <AppIcon name="remove" />
          </M3eIconButton>
          {stats.mode === 'live' && (
            <M3eIconButton
              aria-label="Beschikbaarheid vernieuwen"
              title={
                stats.fetchedAt
                  ? `Vernieuwen (bijgewerkt ${formatRelativeTimeNl(stats.fetchedAt)})`
                  : 'Beschikbaarheid vernieuwen'
              }
              onClick={onRefresh}
            >
              <AppIcon name="refresh" />
            </M3eIconButton>
          )}
        </M3eToolbar>

        <M3eFab
          variant="primary-container"
          aria-label="Ga naar mijn locatie"
          title="Ga naar mijn locatie"
          onClick={onLocateMe}
        >
          <AppIcon name="my_location" />
        </M3eFab>
      </div>

      <div className="overlay-status">
        <M3eCard variant="elevated">
          <div className="status-pill-content" title={fullStatusText}>
            <AppIcon
              name={stats.mode === 'live' ? 'ev_station' : 'search'}
              filled={stats.mode === 'live'}
            />
            <span>{statusText}</span>
          </div>
        </M3eCard>
      </div>
    </>
  );
}
