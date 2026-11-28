import { useEffect, useState } from 'react';

const COMPACT_VIEWPORT_QUERY = '(max-width: 767px)';

/** Returns true when the viewport matches the compact mobile breakpoint (< 768px). */
export function useIsCompactViewport(): boolean {
  const [compact, setCompact] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia(COMPACT_VIEWPORT_QUERY).matches;
    }
    return window.innerWidth < 768;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia(COMPACT_VIEWPORT_QUERY);
    const onChange = () => setCompact(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return compact;
}
