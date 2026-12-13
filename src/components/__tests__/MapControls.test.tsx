import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../icons.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-icon={name} />,
}));

vi.mock('@m3e/react/card', () => ({
  M3eCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@m3e/react/fab', () => ({
  M3eFab: ({
    children,
    onClick,
    variant,
    className,
    title,
    'aria-label': ariaLabel,
    'aria-pressed': ariaPressed,
  }: {
    children?: ReactNode;
    onClick?: () => void;
    variant?: string;
    className?: string;
    title?: string;
    'aria-label'?: string;
    'aria-pressed'?: boolean;
  }) => (
    <button
      type="button"
      data-variant={variant}
      className={className}
      title={title}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      onClick={onClick}
    >
      {children}
    </button>
  ),
}));

vi.mock('@m3e/react/icon-button', () => ({
  M3eIconButton: ({
    children,
    onClick,
    'aria-label': ariaLabel,
  }: {
    children?: ReactNode;
    onClick?: () => void;
    'aria-label'?: string;
  }) => (
    <button type="button" aria-label={ariaLabel} onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock('@m3e/react/loading-indicator', () => ({
  M3eLoadingIndicator: ({ 'aria-label': ariaLabel }: { 'aria-label'?: string }) => (
    <div role="progressbar" aria-label={ariaLabel} />
  ),
}));

vi.mock('@m3e/react/toolbar', () => ({
  M3eToolbar: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

import type { ClusterMeta } from '../../types/charging.ts';
import type { MapViewportStats } from '../ChargingMap.tsx';
import { MapControls } from '../MapControls.tsx';

function mockMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

const CLUSTER_META: ClusterMeta = {
  generatedAt: '2026-11-28T00:00:00Z',
  sourceUrl: 'https://example.test/clusters',
  totalLocations: 42150,
  totalConnectors: 89300,
  fastDcLocations: 2100,
  minZoom: 5,
  maxZoom: 13,
  liveMinZoom: 13.5,
};

const CLUSTER_STATS: MapViewportStats = {
  zoom: 8,
  mode: 'clusters',
  hasData: true,
  visibleStations: 0,
  availableConnections: 0,
  totalConnections: 0,
  truncated: false,
  stale: false,
  fetchedAt: null,
};

const LIVE_STATS: MapViewportStats = {
  zoom: 15,
  mode: 'live',
  hasData: true,
  visibleStations: 14,
  availableConnections: 19,
  totalConnections: 28,
  truncated: false,
  stale: false,
  fetchedAt: '2026-11-28T17:00:00Z',
};

describe('MapControls', () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
  });

  it('renders full status text on desktop viewports in cluster and live mode', () => {
    const expectedCluster = `${CLUSTER_META.totalLocations.toLocaleString('nl-NL')} laadlocaties in NL • Zoom in voor live beschikbaarheid`;
    const expectedLive = `${LIVE_STATS.visibleStations.toLocaleString('nl-NL')} locaties • ${LIVE_STATS.availableConnections.toLocaleString('nl-NL')} van ${LIVE_STATS.totalConnections.toLocaleString('nl-NL')} vrij`;

    const { rerender } = render(
      <MapControls
        stats={CLUSTER_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByText(expectedCluster)).toBeTruthy();

    rerender(
      <MapControls
        stats={LIVE_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByText(expectedLive)).toBeTruthy();
  });

  it('renders concise status text with full text title on compact viewports', () => {
    mockMatchMedia(true);

    const fullCluster = `${CLUSTER_META.totalLocations.toLocaleString('nl-NL')} laadlocaties in NL • Zoom in voor live beschikbaarheid`;
    const compactCluster = `${CLUSTER_META.totalLocations.toLocaleString('nl-NL')} laadlocaties • Zoom in`;
    const fullLive = `${LIVE_STATS.visibleStations.toLocaleString('nl-NL')} locaties • ${LIVE_STATS.availableConnections.toLocaleString('nl-NL')} van ${LIVE_STATS.totalConnections.toLocaleString('nl-NL')} vrij`;
    const compactLive = `${LIVE_STATS.visibleStations.toLocaleString('nl-NL')} locaties • ${LIVE_STATS.availableConnections.toLocaleString('nl-NL')}/${LIVE_STATS.totalConnections.toLocaleString('nl-NL')} vrij`;

    const { rerender } = render(
      <MapControls
        stats={CLUSTER_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    const clusterPill = screen.getByTitle(fullCluster);
    expect(clusterPill.textContent).toBe(compactCluster);

    rerender(
      <MapControls
        stats={LIVE_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    const livePill = screen.getByTitle(fullLive);
    expect(livePill.textContent).toBe(compactLive);
  });

  it('shows loading text when loading and no data is loaded yet on desktop and compact viewports', () => {
    const emptyClusterStats: MapViewportStats = {
      ...CLUSTER_STATS,
      hasData: false,
    };
    const emptyLiveStats: MapViewportStats = {
      ...LIVE_STATS,
      hasData: false,
      visibleStations: 0,
      availableConnections: 0,
      totalConnections: 0,
      fetchedAt: null,
    };

    const { rerender } = render(
      <MapControls
        stats={emptyClusterStats}
        clusterMeta={CLUSTER_META}
        loading={true}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByTitle('Gegevens worden geladen…').textContent).toBe(
      'Gegevens worden geladen…',
    );

    rerender(
      <MapControls
        stats={emptyLiveStats}
        clusterMeta={CLUSTER_META}
        loading={true}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByTitle('Gegevens worden geladen…').textContent).toBe(
      'Gegevens worden geladen…',
    );

    mockMatchMedia(true);

    rerender(
      <MapControls
        stats={emptyLiveStats}
        clusterMeta={CLUSTER_META}
        loading={true}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByTitle('Gegevens worden geladen…').textContent).toBe(
      'Gegevens worden geladen…',
    );
  });

  it('keeps showing loaded stats text while loading a refresh or pan', () => {
    const expectedCluster = `${CLUSTER_META.totalLocations.toLocaleString('nl-NL')} laadlocaties in NL • Zoom in voor live beschikbaarheid`;
    const expectedLive = `${LIVE_STATS.visibleStations.toLocaleString('nl-NL')} locaties • ${LIVE_STATS.availableConnections.toLocaleString('nl-NL')} van ${LIVE_STATS.totalConnections.toLocaleString('nl-NL')} vrij`;

    const { rerender } = render(
      <MapControls
        stats={CLUSTER_STATS}
        clusterMeta={CLUSTER_META}
        loading={true}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByText(expectedCluster)).toBeTruthy();

    rerender(
      <MapControls
        stats={LIVE_STATS}
        clusterMeta={CLUSTER_META}
        loading={true}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByText(expectedLive)).toBeTruthy();
  });

  it('falls back to standard status text when not loading even if hasData is false', () => {
    const emptyClusterStats: MapViewportStats = {
      ...CLUSTER_STATS,
      hasData: false,
    };
    const emptyLiveStats: MapViewportStats = {
      ...LIVE_STATS,
      hasData: false,
      visibleStations: 0,
      availableConnections: 0,
      totalConnections: 0,
      fetchedAt: null,
    };

    const { rerender } = render(
      <MapControls
        stats={emptyClusterStats}
        clusterMeta={CLUSTER_META}
        loading={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.queryByText('Gegevens worden geladen…')).toBeNull();
    expect(
      screen.getByText(
        `${CLUSTER_META.totalLocations.toLocaleString('nl-NL')} laadlocaties in NL • Zoom in voor live beschikbaarheid`,
      ),
    ).toBeTruthy();

    rerender(
      <MapControls
        stats={emptyLiveStats}
        clusterMeta={CLUSTER_META}
        loading={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.queryByText('Gegevens worden geladen…')).toBeNull();
    expect(
      screen.getByText('Geen laadpalen in beeld met huidige filters'),
    ).toBeTruthy();
  });

  it('renders locate FAB variant, icon, aria-pressed, and pulse class for each location mode', () => {
    const onLocateMe = vi.fn();

    const { rerender } = render(
      <MapControls
        stats={LIVE_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        locationMode="off"
        locatingManually={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={onLocateMe}
        onRefresh={vi.fn()}
      />,
    );

    let fab = screen.getByRole('button', { name: 'Mijn locatie tonen' });
    expect(fab.getAttribute('data-variant')).toBe('surface');
    expect(fab.getAttribute('aria-pressed')).toBe('false');
    expect(fab.querySelector('[data-icon="location_disabled"]')).toBeTruthy();
    expect(fab.classList.contains('locate-fab--locating')).toBe(false);

    fab.click();
    expect(onLocateMe).toHaveBeenCalledTimes(1);

    rerender(
      <MapControls
        stats={LIVE_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        locationMode="locating"
        locatingManually={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={onLocateMe}
        onRefresh={vi.fn()}
      />,
    );

    fab = screen.getByRole('button', { name: 'Locatie bepalen…' });
    expect(fab.getAttribute('data-variant')).toBe('surface');
    expect(fab.getAttribute('aria-pressed')).toBe('false');
    expect(fab.querySelector('[data-icon="location_searching"]')).toBeTruthy();
    expect(fab.classList.contains('locate-fab--locating')).toBe(true);

    rerender(
      <MapControls
        stats={LIVE_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        locationMode="locating"
        locatingManually={true}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={onLocateMe}
        onRefresh={vi.fn()}
      />,
    );

    fab = screen.getByRole('button', { name: 'Locatiebepaling annuleren' });
    expect(fab.getAttribute('data-variant')).toBe('primary-container');
    expect(fab.getAttribute('aria-pressed')).toBe('false');
    expect(fab.querySelector('[data-icon="location_searching"]')).toBeTruthy();
    expect(fab.classList.contains('locate-fab--locating')).toBe(true);

    rerender(
      <MapControls
        stats={LIVE_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        locationMode="active"
        locatingManually={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={onLocateMe}
        onRefresh={vi.fn()}
      />,
    );

    fab = screen.getByRole('button', { name: 'Centreer op mijn locatie' });
    expect(fab.getAttribute('data-variant')).toBe('primary-container');
    expect(fab.getAttribute('aria-pressed')).toBe('true');
    expect(fab.querySelector('[data-icon="location_searching"]')).toBeTruthy();
    expect(fab.classList.contains('locate-fab--locating')).toBe(false);

    rerender(
      <MapControls
        stats={LIVE_STATS}
        clusterMeta={CLUSTER_META}
        loading={false}
        locationMode="following"
        locatingManually={false}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onLocateMe={onLocateMe}
        onRefresh={vi.fn()}
      />,
    );

    fab = screen.getByRole('button', { name: 'Mijn locatie verbergen' });
    expect(fab.getAttribute('data-variant')).toBe('primary');
    expect(fab.getAttribute('aria-pressed')).toBe('true');
    expect(fab.querySelector('[data-icon="my_location"]')).toBeTruthy();
    expect(fab.classList.contains('locate-fab--locating')).toBe(false);
  });
});
