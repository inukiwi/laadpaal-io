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
});
