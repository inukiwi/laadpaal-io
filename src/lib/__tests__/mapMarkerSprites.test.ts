import { describe, expect, it } from 'vitest';
import {
  consolidateTinyClusters,
  resolveClusterClickZoom,
  resolveClusterZoom,
} from '../clusterClient.ts';
import {
  buildClusterSpriteKey,
  buildStationSpriteKey,
  getClusterTier,
  parseSpriteKey,
} from '../mapMarkerSprites.ts';
import {
  MAP_OVERLAY_PALETTES,
  getPaletteFingerprint,
  readM3eOverlayPalette,
} from '../mapStyles.ts';

describe('mapMarkerSprites', () => {
  it('classifies cluster tiers by location count thresholds', () => {
    expect(getClusterTier(1)).toBe('small');
    expect(getClusterTier(99)).toBe('small');
    expect(getClusterTier(100)).toBe('medium');
    expect(getClusterTier(999)).toBe('medium');
    expect(getClusterTier(1000)).toBe('large');
    expect(getClusterTier(42_500)).toBe('large');
  });

  it('round-trips cluster sprite keys including Dutch decimal abbreviations', () => {
    const smallKey = buildClusterSpriteKey('small', '24');
    const mediumKey = buildClusterSpriteKey('medium', '380');
    const largeKey = buildClusterSpriteKey('large', '4,2k');

    expect(parseSpriteKey(smallKey)).toEqual({
      kind: 'cluster',
      tier: 'small',
      label: '24',
    });
    expect(parseSpriteKey(mediumKey)).toEqual({
      kind: 'cluster',
      tier: 'medium',
      label: '380',
    });
    expect(parseSpriteKey(largeKey)).toEqual({
      kind: 'cluster',
      tier: 'large',
      label: '4,2k',
    });
  });

  it('round-trips station sprite keys for all statuses, ratios, fast DC, and selection', () => {
    const availableFast = buildStationSpriteKey('available', true, false, '2/4');
    const occupiedSelected = buildStationSpriteKey('occupied', false, true, '0/2');
    const unknownNormal = buildStationSpriteKey('unknown', false, false, '?');

    expect(parseSpriteKey(availableFast)).toEqual({
      kind: 'station',
      status: 'available',
      hasFastDc: true,
      isSelected: false,
      label: '2/4',
    });
    expect(parseSpriteKey(occupiedSelected)).toEqual({
      kind: 'station',
      status: 'occupied',
      hasFastDc: false,
      isSelected: true,
      label: '0/2',
    });
    expect(parseSpriteKey(unknownNormal)).toEqual({
      kind: 'station',
      status: 'unknown',
      hasFastDc: false,
      isSelected: false,
      label: '?',
    });
  });

  it('returns null for unknown or malformed sprite keys', () => {
    expect(parseSpriteKey('')).toBeNull();
    expect(parseSpriteKey('other-icon')).toBeNull();
    expect(parseSpriteKey('m3e-cluster:huge:10')).toBeNull();
    expect(parseSpriteKey('m3e-station:broken:1:0:2')).toBeNull();
  });
});

describe('readM3eOverlayPalette', () => {
  it('falls back to static M3 palettes when no element is provided', () => {
    expect(readM3eOverlayPalette(null, false)).toEqual(MAP_OVERLAY_PALETTES.light);
    expect(readM3eOverlayPalette(null, true)).toEqual(MAP_OVERLAY_PALETTES.dark);
  });

  it('reads live --md-sys-color-* CSS variables from a themed element', () => {
    const el = document.createElement('div');
    el.style.setProperty('--md-sys-color-primary', '#123456');
    el.style.setProperty('--md-sys-color-error-container', '#fedcba');
    document.body.appendChild(el);

    try {
      const palette = readM3eOverlayPalette(el, false);
      expect(palette.primary).toBe('#123456');
      expect(palette.errorContainer).toBe('#fedcba');
      expect(palette.onPrimary).toBe(MAP_OVERLAY_PALETTES.light.onPrimary);
      expect(getPaletteFingerprint(palette)).not.toBe(
        getPaletteFingerprint(MAP_OVERLAY_PALETTES.light),
      );
    } finally {
      el.remove();
    }
  });
});

describe('cluster zoom mapping', () => {
  it('keeps z7/z8 richly populated without overlap while preserving z9+ integer boundaries', () => {
    expect(resolveClusterZoom(5.5)).toBe(6);
    expect(resolveClusterZoom(6.5)).toBe(7);
    expect(resolveClusterZoom(7.0)).toBe(8);
    expect(resolveClusterZoom(7.2)).toBe(8);
    expect(resolveClusterZoom(7.5)).toBe(8);
    expect(resolveClusterZoom(8.1)).toBe(8);
    expect(resolveClusterZoom(8.2)).toBe(9);
    expect(resolveClusterZoom(9.5)).toBe(9);
    expect(resolveClusterZoom(10.0)).toBe(10);
    expect(resolveClusterZoom(11.5)).toBe(11);
    expect(resolveClusterZoom(12.4)).toBe(12);
    expect(resolveClusterZoom(13.4)).toBe(13);
  });

  it('steps smoothly on cluster clicks without skipping intermediate city zooms', () => {
    const liveMin = 13.5;
    expect(resolveClusterClickZoom(7.2, liveMin)).toBeCloseTo(8.85, 2);
    expect(resolveClusterClickZoom(8.85, liveMin)).toBeCloseTo(10.5, 2);
    expect(resolveClusterClickZoom(10.5, liveMin)).toBeCloseTo(12.15, 2);
    expect(resolveClusterClickZoom(12.15, liveMin)).toBeGreaterThanOrEqual(liveMin);
    expect(resolveClusterClickZoom(13.2, liveMin)).toBeLessThanOrEqual(14.2);
  });

  it('absorbs tiny edge clusters into their nearest hub at zoomed-out levels without losing counts', () => {
    const sample = [
      { lon: 6.56, lat: 53.22, locationCount: 1200, connectorCount: 3000, fastDcCount: 20, expansionZoom: 10 },
      { lon: 4.9, lat: 52.37, locationCount: 5000, connectorCount: 12000, fastDcCount: 80, expansionZoom: 10 },
      // Tiny border cluster near Groningen
      { lon: 7.21, lat: 53.18, locationCount: 4, connectorCount: 8, fastDcCount: 1, expansionZoom: 12 },
    ];

    const mergedZ8 = consolidateTinyClusters(sample, 8);
    expect(mergedZ8).toHaveLength(2);
    const groningen = mergedZ8.find((c) => c.lon === 6.56);
    expect(groningen?.locationCount).toBe(1204);
    expect(groningen?.connectorCount).toBe(3008);
    expect(groningen?.fastDcCount).toBe(21);

    // Zoom 10+ preserves all local clusters as standalone badges
    const unmergedZ10 = consolidateTinyClusters(sample, 10);
    expect(unmergedZ10).toHaveLength(3);
  });
});
