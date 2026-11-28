import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../icons.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-icon={name} />,
}));

vi.mock('@m3e/react/card', () => ({
  M3eCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@m3e/react/chips', () => ({
  M3eFilterChipSet: ({
    children,
    'aria-label': ariaLabel,
  }: {
    children?: ReactNode;
    'aria-label'?: string;
  }) => <div aria-label={ariaLabel}>{children}</div>,
  M3eFilterChip: ({
    children,
    selected,
    onClick,
  }: {
    children?: ReactNode;
    selected?: boolean;
    onClick?: () => void;
  }) => (
    <button
      type="button"
      aria-pressed={Boolean(selected)}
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

vi.mock('@m3e/react/list', () => ({
  M3eList: ({ children }: { children?: ReactNode }) => <ul>{children}</ul>,
  M3eListItem: ({ children }: { children?: ReactNode }) => <li>{children}</li>,
}));

vi.mock('@m3e/react/search', () => ({
  M3eSearchBar: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

import { DEFAULT_FILTERS } from '../../lib/chargingStation.ts';
import { TopSearchAndFilters } from '../TopSearchAndFilters.tsx';

function renderBar(
  isLiveMode: boolean,
  onFiltersChange = vi.fn(),
) {
  return render(
    <TopSearchAndFilters
      filters={DEFAULT_FILTERS}
      onFiltersChange={onFiltersChange}
      themePreference="auto"
      onCycleTheme={vi.fn()}
      infoOpen={false}
      onToggleInfo={vi.fn()}
      onSelectLocation={vi.fn()}
      isLiveMode={isLiveMode}
    />,
  );
}

describe('TopSearchAndFilters filter strip visibility and animations', () => {
  afterEach(() => {
    cleanup();
  });

  it('keeps the filter strip mounted, hidden, and inert when not in live mode', () => {
    const { container } = renderBar(false);
    const strip = container.querySelector('.filter-strip') as HTMLElement | null;

    expect(strip).not.toBeNull();
    expect(strip?.classList.contains('filter-strip--hidden')).toBe(true);
    expect(strip?.classList.contains('filter-strip--visible')).toBe(false);
    expect(strip?.getAttribute('aria-hidden')).toBe('true');
    expect(strip?.hasAttribute('inert')).toBe(true);
  });

  it('transitions to visible and interactive when live mode activates, then back to hidden when leaving live mode', () => {
    const onFiltersChange = vi.fn();
    const { container, rerender } = renderBar(false, onFiltersChange);
    const strip = container.querySelector('.filter-strip') as HTMLElement;

    rerender(
      <TopSearchAndFilters
        filters={DEFAULT_FILTERS}
        onFiltersChange={onFiltersChange}
        themePreference="auto"
        onCycleTheme={vi.fn()}
        infoOpen={false}
        onToggleInfo={vi.fn()}
        onSelectLocation={vi.fn()}
        isLiveMode
      />,
    );

    expect(strip.classList.contains('filter-strip--visible')).toBe(true);
    expect(strip.classList.contains('filter-strip--hidden')).toBe(false);
    expect(strip.getAttribute('aria-hidden')).toBe('false');
    expect(strip.hasAttribute('inert')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Alleen beschikbaar' }));
    expect(onFiltersChange).toHaveBeenCalledWith({
      ...DEFAULT_FILTERS,
      onlyAvailable: true,
    });

    rerender(
      <TopSearchAndFilters
        filters={DEFAULT_FILTERS}
        onFiltersChange={onFiltersChange}
        themePreference="auto"
        onCycleTheme={vi.fn()}
        infoOpen={false}
        onToggleInfo={vi.fn()}
        onSelectLocation={vi.fn()}
        isLiveMode={false}
      />,
    );

    expect(container.querySelector('.filter-strip')).toBe(strip);
    expect(strip.classList.contains('filter-strip--hidden')).toBe(true);
    expect(strip.classList.contains('filter-strip--visible')).toBe(false);
    expect(strip.getAttribute('aria-hidden')).toBe('true');
    expect(strip.hasAttribute('inert')).toBe(true);
  });

  it('updates --overlay-top-bottom on .app-shell based on live mode and overlay height', () => {
    const shell = document.createElement('div');
    shell.className = 'app-shell';
    document.body.appendChild(shell);
    vi.spyOn(shell, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      bottom: 800,
      left: 0,
      right: 1200,
      width: 1200,
      height: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const { rerender } = render(
      <TopSearchAndFilters
        filters={DEFAULT_FILTERS}
        onFiltersChange={vi.fn()}
        themePreference="auto"
        onCycleTheme={vi.fn()}
        infoOpen={false}
        onToggleInfo={vi.fn()}
        onSelectLocation={vi.fn()}
        isLiveMode={false}
      />,
      { container: shell },
    );

    const header = shell.querySelector('.overlay-top') as HTMLElement;
    const row = shell.querySelector('.overlay-top__row') as HTMLElement;

    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({
      top: 12,
      bottom: 68,
      left: 12,
      right: 572,
      width: 560,
      height: 56,
      x: 12,
      y: 12,
      toJSON: () => ({}),
    });
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({
      top: 12,
      bottom: 164,
      left: 12,
      right: 572,
      width: 560,
      height: 152,
      x: 12,
      y: 12,
      toJSON: () => ({}),
    });

    rerender(
      <TopSearchAndFilters
        filters={DEFAULT_FILTERS}
        onFiltersChange={vi.fn()}
        themePreference="auto"
        onCycleTheme={vi.fn()}
        infoOpen={false}
        onToggleInfo={vi.fn()}
        onSelectLocation={vi.fn()}
        isLiveMode
      />,
    );
    expect(shell.style.getPropertyValue('--overlay-top-bottom')).toBe('164px');

    rerender(
      <TopSearchAndFilters
        filters={DEFAULT_FILTERS}
        onFiltersChange={vi.fn()}
        themePreference="auto"
        onCycleTheme={vi.fn()}
        infoOpen={false}
        onToggleInfo={vi.fn()}
        onSelectLocation={vi.fn()}
        isLiveMode={false}
      />,
    );
    expect(shell.style.getPropertyValue('--overlay-top-bottom')).toBe('68px');

    shell.remove();
  });
});
