import type { StyleSpecification } from 'maplibre-gl';

export type MapStyleInput = string | StyleSpecification;

/**
 * Basemap styles for Light and Dark modes (OpenFreeMap — 100% free, keyless, OpenStreetMap data).
 *
 * To use your own custom MapLibre style JSON (e.g. edited in Maputnik to match the M3 Expressive
 * color palette), replace either URL below with a local JSON import or StyleSpecification object.
 */
export const MAP_STYLES: Record<'light' | 'dark', MapStyleInput> = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/fiord',
};

/**
 * Material 3 Expressive semantic color tokens used to render map overlays
 * (clusters, charging point pins, and user location indicator).
 */
export interface MapOverlayPalette {
  isDark: boolean;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
}

/**
 * Fallback Material 3 tonal-spot palette derived from the app's seed color (#006B5E).
 * At runtime, `readM3eOverlayPalette` reads the live `--md-sys-color-*` tokens computed
 * by `<M3eTheme>` so map markers always stay 100% synchronized with the M3E UI.
 */
export const MAP_OVERLAY_PALETTES: Record<'light' | 'dark', MapOverlayPalette> = {
  light: {
    isDark: false,
    primary: '#006B5E',
    onPrimary: '#FFFFFF',
    primaryContainer: '#9EF2E2',
    onPrimaryContainer: '#00201B',
    secondary: '#4A635E',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#CDE8E1',
    onSecondaryContainer: '#06201B',
    tertiary: '#446179',
    onTertiary: '#FFFFFF',
    tertiaryContainer: '#CBE6FF',
    onTertiaryContainer: '#001E31',
    error: '#BA1A1A',
    onError: '#FFFFFF',
    errorContainer: '#FFDAD6',
    onErrorContainer: '#93000A',
    surfaceContainerLowest: '#FFFFFF',
    surfaceContainerLow: '#EFF5F2',
    surfaceContainerHigh: '#E3EAE7',
    surfaceContainerHighest: '#DDE4E1',
    onSurface: '#171D1B',
    onSurfaceVariant: '#3F4946',
    outline: '#6F7976',
    outlineVariant: '#BEC9C5',
    inverseSurface: '#2B3230',
    inverseOnSurface: '#ECF2EF',
  },
  dark: {
    isDark: true,
    primary: '#82D5C6',
    onPrimary: '#003730',
    primaryContainer: '#005046',
    onPrimaryContainer: '#9EF2E2',
    secondary: '#B1CCC5',
    onSecondary: '#1C3530',
    secondaryContainer: '#334B46',
    onSecondaryContainer: '#CDE8E1',
    tertiary: '#ACC9E5',
    onTertiary: '#143349',
    tertiaryContainer: '#2C4960',
    onTertiaryContainer: '#CBE6FF',
    error: '#FFB4AB',
    onError: '#690005',
    errorContainer: '#93000A',
    onErrorContainer: '#FFDAD6',
    surfaceContainerLowest: '#090F0E',
    surfaceContainerLow: '#171D1B',
    surfaceContainerHigh: '#252B2A',
    surfaceContainerHighest: '#303634',
    onSurface: '#DDE4E1',
    onSurfaceVariant: '#BEC9C5',
    outline: '#899390',
    outlineVariant: '#3F4946',
    inverseSurface: '#DDE4E1',
    inverseOnSurface: '#2B3230',
  },
};

const CSS_TOKEN_MAP: Record<Exclude<keyof MapOverlayPalette, 'isDark'>, string> = {
  primary: '--md-sys-color-primary',
  onPrimary: '--md-sys-color-on-primary',
  primaryContainer: '--md-sys-color-primary-container',
  onPrimaryContainer: '--md-sys-color-on-primary-container',
  secondary: '--md-sys-color-secondary',
  onSecondary: '--md-sys-color-on-secondary',
  secondaryContainer: '--md-sys-color-secondary-container',
  onSecondaryContainer: '--md-sys-color-on-secondary-container',
  tertiary: '--md-sys-color-tertiary',
  onTertiary: '--md-sys-color-on-tertiary',
  tertiaryContainer: '--md-sys-color-tertiary-container',
  onTertiaryContainer: '--md-sys-color-on-tertiary-container',
  error: '--md-sys-color-error',
  onError: '--md-sys-color-on-error',
  errorContainer: '--md-sys-color-error-container',
  onErrorContainer: '--md-sys-color-on-error-container',
  surfaceContainerLowest: '--md-sys-color-surface-container-lowest',
  surfaceContainerLow: '--md-sys-color-surface-container-low',
  surfaceContainerHigh: '--md-sys-color-surface-container-high',
  surfaceContainerHighest: '--md-sys-color-surface-container-highest',
  onSurface: '--md-sys-color-on-surface',
  onSurfaceVariant: '--md-sys-color-on-surface-variant',
  outline: '--md-sys-color-outline',
  outlineVariant: '--md-sys-color-outline-variant',
  inverseSurface: '--md-sys-color-inverse-surface',
  inverseOnSurface: '--md-sys-color-inverse-on-surface',
};

export function getMapStyle(isDark: boolean): MapStyleInput {
  return isDark ? MAP_STYLES.dark : MAP_STYLES.light;
}

export function getOverlayPalette(isDark: boolean): MapOverlayPalette {
  return isDark ? MAP_OVERLAY_PALETTES.dark : MAP_OVERLAY_PALETTES.light;
}

/**
 * Reads the live `--md-sys-color-*` CSS tokens from a DOM element inside `<M3eTheme>`,
 * falling back per-token to the static M3 palette when unavailable.
 */
export function readM3eOverlayPalette(
  element: Element | null,
  isDark: boolean,
): MapOverlayPalette {
  const fallback = getOverlayPalette(isDark);
  if (!element || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return fallback;
  }

  const styles = window.getComputedStyle(element);
  const resolved: MapOverlayPalette = { ...fallback, isDark };

  (Object.keys(CSS_TOKEN_MAP) as Array<keyof typeof CSS_TOKEN_MAP>).forEach((key) => {
    const raw = styles.getPropertyValue(CSS_TOKEN_MAP[key]).trim();
    if (raw) {
      resolved[key] = raw;
    }
  });

  return resolved;
}

/** Creates a compact fingerprint so callers can detect live M3E theme changes. */
export function getPaletteFingerprint(palette: MapOverlayPalette): string {
  return [
    palette.isDark ? 'd' : 'l',
    palette.primary,
    palette.primaryContainer,
    palette.secondaryContainer,
    palette.tertiary,
    palette.errorContainer,
    palette.surfaceContainerLowest,
    palette.surfaceContainerHighest,
  ].join('|');
}
