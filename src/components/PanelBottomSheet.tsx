import {
  M3eBottomSheet,
  type M3eBottomSheetElement,
} from '@m3e/react/bottom-sheet';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const SHEET_DETENTS = ['fit', 'half', 'full'];
const EXIT_FALLBACK_MS = 380;

interface PanelBottomSheetProps {
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
  children: ReactNode;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Controlled wrapper around `M3eBottomSheet` that coordinates Material 3 enter/exit
 * transitions, cleanly hides the underlying web component on unmount, and ignores
 * stale or initial `closed` events from detached, unopened, or closing sheets.
 */
export function PanelBottomSheet({
  open,
  onClose,
  onExited,
  children,
}: PanelBottomSheetProps) {
  const [rendered, setRendered] = useState(open);
  const [sheetOpen, setSheetOpen] = useState(false);

  if (open && !rendered) {
    setRendered(true);
  }

  const reducedMotion = prefersReducedMotion();
  const effectiveOpen = open && (sheetOpen || reducedMotion);

  const sheetRef = useRef<M3eBottomSheetElement | null>(null);
  const mountedRef = useRef(false);
  const hasOpenedRef = useRef(effectiveOpen);
  if (effectiveOpen) {
    hasOpenedRef.current = true;
  }

  const effectiveOpenRef = useRef(effectiveOpen);
  effectiveOpenRef.current = effectiveOpen;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useLayoutEffect(() => {
    if (!rendered) {
      hasOpenedRef.current = false;
      return;
    }

    mountedRef.current = true;
    const sheet = sheetRef.current;
    if (
      effectiveOpenRef.current &&
      sheet &&
      typeof sheet.show === 'function' &&
      !sheet.open
    ) {
      sheet.show();
    }

    return () => {
      mountedRef.current = false;
      if (sheet && typeof sheet.hide === 'function') {
        sheet.hide();
      }
    };
  }, [rendered]);

  useEffect(() => {
    if (!rendered) return;

    if (open) {
      if (prefersReducedMotion()) {
        return;
      }

      let frame1 = 0;
      let frame2 = 0;
      // Wait two frames so SuppressInitialAnimation clears :state(--no-animate)
      // and the browser paints the initial offscreen position before opening.
      frame1 = window.requestAnimationFrame(() => {
        frame2 = window.requestAnimationFrame(() => {
          hasOpenedRef.current = true;
          setSheetOpen(true);
        });
      });

      return () => {
        window.cancelAnimationFrame(frame1);
        window.cancelAnimationFrame(frame2);
      };
    }

    setSheetOpen(false);

    let finished = false;
    const finishExit = () => {
      if (finished) return;
      finished = true;
      hasOpenedRef.current = false;
      setRendered(false);
      onExitedRef.current?.();
    };

    const sheet = sheetRef.current;
    if (prefersReducedMotion() || !hasOpenedRef.current || !sheet) {
      finishExit();
      return;
    }

    const onTransitionEnd = (event: Event) => {
      if (
        event.target === sheet &&
        (event as TransitionEvent).propertyName === 'transform'
      ) {
        finishExit();
      }
    };

    sheet.addEventListener('transitionend', onTransitionEnd);
    const timeoutId = window.setTimeout(finishExit, EXIT_FALLBACK_MS);

    return () => {
      finished = true;
      sheet.removeEventListener('transitionend', onTransitionEnd);
      window.clearTimeout(timeoutId);
    };
  }, [open, rendered]);

  const handleClosed = useCallback(() => {
    if (mountedRef.current && effectiveOpenRef.current) {
      onCloseRef.current();
    }
  }, []);

  if (!rendered) return null;

  return (
    <M3eBottomSheet
      ref={sheetRef}
      open={effectiveOpen}
      handle
      hideable
      handleLabel="Sleep om paneel aan te passen of te sluiten"
      detents={SHEET_DETENTS}
      onClosed={handleClosed}
    >
      {children}
    </M3eBottomSheet>
  );
}
