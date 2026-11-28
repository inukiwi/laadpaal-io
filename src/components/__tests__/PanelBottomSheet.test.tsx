import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  type ReactNode,
  StrictMode,
  forwardRef,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeBottomSheetElement extends HTMLDivElement {
  open: boolean;
  inert: boolean;
  show: () => void;
  hide: () => void;
}

const mockState = vi.hoisted(() => ({
  currentOpenSheet: null as FakeBottomSheetElement | null,
  lastCreatedSheet: null as FakeBottomSheetElement | null,
}));

vi.mock('../../icons.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-icon={name} />,
}));

vi.mock('@m3e/react/bottom-sheet', () => {
  const M3eBottomSheet = forwardRef<
    FakeBottomSheetElement,
    {
      open?: boolean;
      onClosed?: () => void;
      children?: ReactNode;
    }
  >(function MockM3eBottomSheet({ open = false, onClosed, children }, ref) {
    const closedListenerRef = useRef<(() => void) | undefined>(undefined);
    const prevOpenRef = useRef<boolean | undefined>(undefined);
    const elementRef = useRef<FakeBottomSheetElement | null>(null);

    const applyOpenUpdate = (sheetEl: FakeBottomSheetElement, isOpen: boolean) => {
      if (isOpen) {
        if (
          mockState.currentOpenSheet &&
          mockState.currentOpenSheet !== sheetEl
        ) {
          mockState.currentOpenSheet.hide();
        }
        mockState.currentOpenSheet = sheetEl;
        sheetEl.inert = false;
      } else {
        window.requestAnimationFrame(() => {
          sheetEl.inert = true;
        });
        if (mockState.currentOpenSheet === sheetEl) {
          mockState.currentOpenSheet = null;
        }
        // Mirrors @lit/react leaving the DOM event listener attached after unmount
        closedListenerRef.current?.();
      }
    };

    const setElementRef = useCallback(
      (node: HTMLDivElement | null) => {
        if (node) {
          const sheetEl = node as FakeBottomSheetElement;
          if (typeof sheetEl.show !== 'function') {
            sheetEl.open = open;
            sheetEl.inert = false;
            sheetEl.show = () => {
              if (!sheetEl.open) {
                sheetEl.open = true;
                queueMicrotask(() => {
                  if (sheetEl.open) {
                    applyOpenUpdate(sheetEl, true);
                  }
                });
              }
            };
            sheetEl.hide = () => {
              if (!sheetEl.open) return;
              sheetEl.open = false;
              queueMicrotask(() => {
                if (!sheetEl.open) {
                  applyOpenUpdate(sheetEl, false);
                }
              });
            };
          }
          elementRef.current = sheetEl;
          mockState.lastCreatedSheet = sheetEl;
          if (typeof ref === 'function') {
            ref(sheetEl);
          } else if (ref) {
            ref.current = sheetEl;
          }
        } else {
          if (typeof ref === 'function') {
            ref(null);
          } else if (ref) {
            ref.current = null;
          }
        }
      },
      [ref],
    );

    useLayoutEffect(() => {
      // Mirrors @lit/react attaching onClosed without removing it on unmount
      if (onClosed) {
        closedListenerRef.current = onClosed;
      }

      const sheetEl = elementRef.current;
      if (!sheetEl) return;

      const prevOpen = prevOpenRef.current;
      prevOpenRef.current = open;

      if (prevOpen === undefined) {
        sheetEl.open = open;
        // Mirrors Lit ReactiveElement firing updated() on first render even when open={false}
        queueMicrotask(() => {
          applyOpenUpdate(sheetEl, sheetEl.open);
        });
      } else if (prevOpen !== open) {
        if (open) {
          sheetEl.show();
        } else {
          sheetEl.hide();
        }
      }
    });

    return (
      <div
        ref={setElementRef}
        data-testid="bottom-sheet"
        data-open={String(open)}
      >
        {children}
      </div>
    );
  });

  return { M3eBottomSheet };
});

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
import { InfoPanel } from '../InfoPanel.tsx';
import { PanelBottomSheet } from '../PanelBottomSheet.tsx';
import { StationDetailSheet } from '../StationDetailSheet.tsx';

function mockMediaQueries(isCompact: boolean, reducedMotion = false) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion')
        ? reducedMotion
        : isCompact,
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

async function flushMicrotasks() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function flushEnterAnimation() {
  await act(async () => {
    await new Promise<void>((resolve) =>
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => resolve()),
      ),
    );
    await Promise.resolve();
    await Promise.resolve();
  });
}

function dispatchTransformTransitionEnd(el: HTMLElement) {
  act(() => {
    const event = Object.assign(new Event('transitionend', { bubbles: false }), {
      propertyName: 'transform',
    });
    el.dispatchEvent(event);
  });
}

const SAMPLE_STATION: StationSummary = {
  id: 'station-1',
  lon: 4.9,
  lat: 52.37,
  address: 'Damrak 1, Amsterdam',
  operatorLabel: 'Vattenfall',
  availableCount: 2,
  totalCount: 2,
  maxPowerKw: 11,
  hasFastDc: false,
  status: 'available',
  matchesFilter: true,
  matchingAvailabilities: [],
  lastUpdated: '2026-11-28T16:00:00Z',
  feature: {
    type: 'Feature',
    id: 'station-1',
    geometry: { type: 'Point', coordinates: [4.9, 52.37] },
    properties: {
      address: 'Damrak 1, Amsterdam',
      availabilities: [],
      last_updated: '2026-11-28T16:00:00Z',
      cpo_id: 'NL-VAT',
    },
  },
};

describe('PanelBottomSheet animations and reopen behavior', () => {
  beforeEach(() => {
    mockState.currentOpenSheet = null;
    mockState.lastCreatedSheet = null;
    mockMediaQueries(true, false);
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('animates InfoPanel in after two frames despite initial closed event, animates out on close, and reopens cleanly', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open info
          </button>
          <InfoPanel open={open} isLiveMode={false} onClose={() => setOpen(false)} />
        </>
      );
    }

    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Open info' }));
    const initialSheet = screen.getByTestId('bottom-sheet');
    expect(initialSheet.getAttribute('data-open')).toBe('false');

    // Flush the initial microtask where Lit fires "closed" on open={false}
    await flushMicrotasks();
    expect(screen.getByTestId('bottom-sheet')).toBeTruthy();

    await flushEnterAnimation();
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'true',
    );
    expect(mockState.lastCreatedSheet?.open).toBe(true);
    expect(mockState.lastCreatedSheet?.inert).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }));
    await flushMicrotasks();

    // Still mounted while exit transition plays
    const closingSheet = screen.getByTestId('bottom-sheet');
    expect(closingSheet.getAttribute('data-open')).toBe('false');

    dispatchTransformTransitionEnd(closingSheet);
    await flushMicrotasks();
    expect(screen.queryByTestId('bottom-sheet')).toBeNull();

    // Reopen again
    fireEvent.click(screen.getByRole('button', { name: 'Open info' }));
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'false',
    );
    await flushEnterAnimation();
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'true',
    );
    expect(mockState.lastCreatedSheet?.open).toBe(true);
    expect(mockState.lastCreatedSheet?.inert).toBe(false);
  });

  it('retains StationDetailSheet content during exit fallback timer and reopens cleanly', async () => {
    vi.useFakeTimers();

    function Harness() {
      const [station, setStation] = useState<StationSummary | null>(null);
      return (
        <>
          <button type="button" onClick={() => setStation(SAMPLE_STATION)}>
            Open station
          </button>
          <StationDetailSheet
            station={station}
            onClose={() => setStation(null)}
            onRefresh={vi.fn()}
          />
        </>
      );
    }

    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Open station' }));
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'false',
    );

    await flushMicrotasks();
    expect(screen.getByTestId('bottom-sheet')).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'true',
    );
    expect(mockState.lastCreatedSheet?.inert).toBe(false);
    expect(screen.getByText('Damrak 1, Amsterdam')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }));
    await flushMicrotasks();

    // Station details remain visible while sliding down
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'false',
    );
    expect(screen.getByText('Damrak 1, Amsterdam')).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.queryByTestId('bottom-sheet')).toBeNull();

    // Reopen StationDetailSheet
    fireEvent.click(screen.getByRole('button', { name: 'Open station' }));
    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'true',
    );
    expect(mockState.lastCreatedSheet?.inert).toBe(false);
    expect(screen.getByText('Damrak 1, Amsterdam')).toBeTruthy();
  });

  it('cancels exit unmount if reopened mid-transition', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
          <PanelBottomSheet open={open} onClose={() => setOpen(false)}>
            <div>Interruptible content</div>
          </PanelBottomSheet>
        </>
      );
    }

    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    await flushEnterAnimation();
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await flushMicrotasks();
    const closingSheet = screen.getByTestId('bottom-sheet');
    expect(closingSheet.getAttribute('data-open')).toBe('false');

    // Reopen before transitionend fires
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    await flushEnterAnimation();

    // Even if a stale transitionend fires, the sheet remains open
    dispatchTransformTransitionEnd(closingSheet);
    await flushMicrotasks();

    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'true',
    );
    expect(screen.getByText('Interruptible content')).toBeTruthy();
  });

  it('opens and unmounts immediately without becoming inert when prefers-reduced-motion is enabled', async () => {
    mockMediaQueries(true, true);

    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open info
          </button>
          <InfoPanel open={open} isLiveMode={false} onClose={() => setOpen(false)} />
        </>
      );
    }

    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Open info' }));
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'true',
    );
    await flushEnterAnimation();
    expect(mockState.lastCreatedSheet?.open).toBe(true);
    expect(mockState.lastCreatedSheet?.inert).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }));
    await flushMicrotasks();
    expect(screen.queryByTestId('bottom-sheet')).toBeNull();
  });

  it('calls onClose once when a mounted sheet is dismissed via hide() and allows reopening', async () => {
    const onCloseSpy = vi.fn();

    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Reopen
          </button>
          <PanelBottomSheet
            open={open}
            onClose={() => {
              onCloseSpy();
              setOpen(false);
            }}
          >
            <div>Sheet body</div>
          </PanelBottomSheet>
        </>
      );
    }

    render(<Harness />);
    await flushEnterAnimation();
    expect(screen.getByText('Sheet body')).toBeTruthy();

    act(() => {
      mockState.lastCreatedSheet?.hide();
    });
    await flushMicrotasks();

    expect(onCloseSpy).toHaveBeenCalledTimes(1);
    dispatchTransformTransitionEnd(screen.getByTestId('bottom-sheet'));
    await flushMicrotasks();
    expect(screen.queryByText('Sheet body')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    await flushEnterAnimation();
    expect(screen.getByTestId('bottom-sheet').getAttribute('data-open')).toBe(
      'true',
    );
    expect(onCloseSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps StationDetailSheet open when switching directly from InfoPanel, closing, and reopening', async () => {
    function Harness() {
      const [infoOpen, setInfoOpen] = useState(false);
      const [station, setStation] = useState<StationSummary | null>(null);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setStation(null);
              setInfoOpen(true);
            }}
          >
            Open info
          </button>
          <button
            type="button"
            onClick={() => {
              setInfoOpen(false);
              setStation(SAMPLE_STATION);
            }}
          >
            Open station
          </button>
          <InfoPanel
            open={infoOpen}
            isLiveMode={false}
            onClose={() => setInfoOpen(false)}
          />
          <StationDetailSheet
            station={station}
            onClose={() => setStation(null)}
            onRefresh={vi.fn()}
          />
        </>
      );
    }

    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Open info' }));
    await flushEnterAnimation();
    expect(screen.getByText('Openbare laadpalen in Nederland')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Open station' }));
    await flushEnterAnimation();
    expect(screen.getByText('Damrak 1, Amsterdam')).toBeTruthy();

    const sheetsDuringSwitch = screen.getAllByTestId('bottom-sheet');
    const closingInfoSheet = sheetsDuringSwitch.find(
      (el) => el.getAttribute('data-open') === 'false',
    );
    if (closingInfoSheet) {
      dispatchTransformTransitionEnd(closingInfoSheet);
      await flushMicrotasks();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }));
    await flushMicrotasks();
    dispatchTransformTransitionEnd(screen.getByTestId('bottom-sheet'));
    await flushMicrotasks();
    expect(screen.queryByTestId('bottom-sheet')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Open station' }));
    await flushEnterAnimation();
    expect(screen.getByText('Damrak 1, Amsterdam')).toBeTruthy();
    expect(mockState.lastCreatedSheet?.open).toBe(true);
  });

  it('stays open under React StrictMode and still fires onClose when dismissed while mounted', async () => {
    const onClose = vi.fn();

    render(
      <StrictMode>
        <PanelBottomSheet open onClose={onClose}>
          <div>StrictMode content</div>
        </PanelBottomSheet>
      </StrictMode>,
    );

    await flushEnterAnimation();
    expect(screen.getByText('StrictMode content')).toBeTruthy();
    expect(mockState.lastCreatedSheet?.open).toBe(true);
    expect(mockState.lastCreatedSheet?.inert).toBe(false);
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      mockState.lastCreatedSheet?.hide();
    });
    await flushMicrotasks();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
