import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../icons.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-icon={name} />,
}));

vi.mock('@m3e/react/bottom-sheet', () => ({
  M3eBottomSheet: ({ children }: { children?: ReactNode }) => (
    <div data-testid="bottom-sheet">{children}</div>
  ),
}));

vi.mock('@m3e/react/button', () => ({
  M3eButton: ({
    children,
    href,
    onClick,
  }: {
    children?: ReactNode;
    href?: string;
    onClick?: () => void;
  }) =>
    href ? (
      <a href={href}>{children}</a>
    ) : (
      <button type="button" onClick={onClick}>
        {children}
      </button>
    ),
}));

vi.mock('@m3e/react/card', () => ({
  M3eCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@m3e/react/divider', () => ({
  M3eDivider: () => <hr />,
}));

vi.mock('@m3e/react/heading', () => ({
  M3eHeading: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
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

vi.mock('@m3e/react/list', () => ({
  M3eList: ({ children }: { children?: ReactNode }) => <ul>{children}</ul>,
  M3eListItem: ({ children }: { children?: ReactNode }) => <li>{children}</li>,
}));

import type { StationSummary } from '../../types/charging.ts';
import { StationDetailSheet } from '../StationDetailSheet.tsx';

const MOCK_STATION: StationSummary = {
  id: 'NL-UT-123',
  lat: 52.0907,
  lon: 5.1214,
  address: 'De Savornin Lohmanlaan 1',
  operatorLabel: 'Ubitricity',
  lastUpdated: new Date().toISOString(),
  availableCount: 1,
  totalCount: 2,
  maxPowerKw: 22,
  hasFastDc: false,
  status: 'available',
  matchesFilter: true,
  matchingAvailabilities: [],
  feature: {
    type: 'Feature',
    id: 'NL-UT-123',
    geometry: {
      type: 'Point',
      coordinates: [5.1214, 52.0907],
    },
    properties: {
      address: 'De Savornin Lohmanlaan 1',
      last_updated: '2026-11-28T19:00:00Z',
      cpo_id: 'Ubitricity',
      availabilities: [],
    },
  },
};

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

describe('StationDetailSheet', () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
  });

  it('calls onShare with the current station when the Delen button is clicked on desktop', () => {
    const onShare = vi.fn();
    render(
      <StationDetailSheet
        station={MOCK_STATION}
        onClose={vi.fn()}
        onRefresh={vi.fn()}
        onShare={onShare}
      />,
    );

    const shareButton = screen.getByRole('button', { name: 'Delen' });
    fireEvent.click(shareButton);

    expect(onShare).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledWith(MOCK_STATION);
  });

  it('renders an icon-only Delen button on compact mobile viewports', () => {
    mockMatchMedia(true);
    const onShare = vi.fn();
    render(
      <StationDetailSheet
        station={MOCK_STATION}
        onClose={vi.fn()}
        onRefresh={vi.fn()}
        onShare={onShare}
      />,
    );

    const shareButton = screen.getByRole('button', { name: 'Delen' });
    expect(shareButton.textContent).toBe('');
    fireEvent.click(shareButton);

    expect(onShare).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledWith(MOCK_STATION);
  });
});
