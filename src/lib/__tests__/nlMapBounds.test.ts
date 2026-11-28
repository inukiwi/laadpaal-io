import { describe, expect, it } from 'vitest';
import {
  NL_BBOX,
  isPointInNetherlandsEnvelope,
} from '../../../shared/nlBoundary.ts';
import {
  NL_MAX_ZOOM,
  NL_VIEWPORT_BOUNDS,
  computeNlMinZoom,
  constrainNetherlandsCamera,
  latFromMercatorY,
  lngFromMercatorX,
  mercatorXFromLng,
  mercatorYFromLat,
} from '../nlMapBounds.ts';

describe('nlMapBounds', () => {
  it('round-trips Web Mercator coordinates accurately around the Netherlands', () => {
    const lon = 5.2913;
    const lat = 52.1326;
    expect(lngFromMercatorX(mercatorXFromLng(lon))).toBeCloseTo(lon, 10);
    expect(latFromMercatorY(mercatorYFromLat(lat))).toBeCloseTo(lat, 10);
  });

  it('computes viewport-appropriate minimum zoom levels so the full country fits without showing Europe', () => {
    const mobileMin = computeNlMinZoom(390, 844);
    const laptopMin = computeNlMinZoom(1440, 900);
    const desktopMin = computeNlMinZoom(1920, 1080);

    expect(mobileMin).toBeGreaterThanOrEqual(5.8);
    expect(mobileMin).toBeLessThan(6.3);
    expect(laptopMin).toBeGreaterThanOrEqual(6.7);
    expect(laptopMin).toBeLessThan(7.2);
    expect(desktopMin).toBeGreaterThanOrEqual(7.0);
    expect(desktopMin).toBeLessThan(7.5);
  });

  it('prevents zooming out beyond the Netherlands minZoom or zooming past maxZoom', () => {
    const minZoom = computeNlMinZoom(1920, 1080);
    const zoomedOut = constrainNetherlandsCamera(5.29, 52.13, 2, 1920, 1080);
    expect(zoomedOut.zoom).toBeCloseTo(minZoom, 6);

    const zoomedIn = constrainNetherlandsCamera(5.29, 52.13, 25, 1920, 1080);
    expect(zoomedIn.zoom).toBe(NL_MAX_ZOOM);
  });

  it('locks the Netherlands centered when fully zoomed out on desktop and mobile', () => {
    const expectedCenterLng =
      (NL_VIEWPORT_BOUNDS.minLon + NL_VIEWPORT_BOUNDS.maxLon) / 2;

    // Desktop 1920x1080 at minZoom: trying to drag west to England or east to Germany stays centered
    const minDesktop = computeNlMinZoom(1920, 1080);
    const draggedWest = constrainNetherlandsCamera(-2.0, 52.1, minDesktop, 1920, 1080);
    const draggedEast = constrainNetherlandsCamera(14.0, 52.1, minDesktop, 1920, 1080);
    expect(draggedWest.lng).toBeCloseTo(expectedCenterLng, 4);
    expect(draggedEast.lng).toBeCloseTo(expectedCenterLng, 4);

    // Mobile 390x844 at minZoom: trying to drag far north or south stays centered
    const minMobile = computeNlMinZoom(390, 844);
    const draggedSouth = constrainNetherlandsCamera(5.29, 45.0, minMobile, 390, 844);
    const draggedNorth = constrainNetherlandsCamera(5.29, 60.0, minMobile, 390, 844);
    expect(draggedSouth.lat).toBeCloseTo(draggedNorth.lat, 4);
  });

  it('allows centering every corner of the Netherlands at street zoom', () => {
    const dutchDestinations: Array<[string, number, number]> = [
      ['Amsterdam', 4.9041, 52.3676],
      ['Maastricht', 5.691, 50.8514],
      ['Vaals', 6.018, 50.77],
      ['Cadzand', 3.409, 51.37],
      ['Bad Nieuweschans', 7.204, 53.1805],
      ['Texel', 4.7977, 53.0544],
      ['Terschelling', 5.2189, 53.3596],
      ['Schiermonnikoog', 6.161, 53.489],
    ];

    for (const [name, lon, lat] of dutchDestinations) {
      const result = constrainNetherlandsCamera(lon, lat, 14.5, 1920, 1080);
      expect(result.lng, `${name} lng should stay centered`).toBeCloseTo(lon, 4);
      expect(result.lat, `${name} lat should stay centered`).toBeCloseTo(lat, 4);
    }
  });

  it('clamps attempts to pan into Belgium, Germany, France, UK, or open North Sea back to the Dutch border', () => {
    const foreignTargets: Array<[string, number, number]> = [
      ['Antwerp (BE)', 4.4025, 51.2194],
      ['Brussels (BE)', 4.3517, 50.8503],
      ['Paris (FR)', 2.3522, 48.8566],
      ['London (UK)', -0.1276, 51.5072],
      ['Düsseldorf (DE)', 6.7735, 51.2277],
      ['Cologne (DE)', 6.9603, 50.9375],
      ['Berlin (DE)', 13.405, 52.52],
      ['Open North Sea', 3.0, 53.2],
      ['New York (US)', -74.006, 40.7128],
    ];

    for (const [name, lon, lat] of foreignTargets) {
      const result = constrainNetherlandsCamera(lon, lat, 13.5, 1440, 900);
      expect(result.lng, `${name} lng should stay in NL bbox`).toBeGreaterThanOrEqual(
        NL_BBOX.minLon - 1e-6,
      );
      expect(result.lng, `${name} lng should stay in NL bbox`).toBeLessThanOrEqual(
        NL_BBOX.maxLon + 1e-6,
      );
      expect(result.lat, `${name} lat should stay in NL bbox`).toBeGreaterThanOrEqual(
        NL_BBOX.minLat - 1e-6,
      );
      expect(result.lat, `${name} lat should stay in NL bbox`).toBeLessThanOrEqual(
        NL_BBOX.maxLat + 1e-6,
      );
      // Should have been pulled significantly back from the foreign coordinate
      const moved =
        Math.hypot(result.lng - lon, result.lat - lat) > 0.05;
      expect(moved, `${name} should be clamped back to Dutch border`).toBe(true);
    }
  });

  it('is idempotent when applied repeatedly (as required by MapLibre constrainState)', () => {
    const testCases: Array<[number, number, number, number, number]> = [
      [4.4025, 51.2194, 14, 1440, 900],
      [6.9603, 50.9375, 12, 1920, 1080],
      [2.0, 53.0, 6.0, 390, 844],
      [10.0, 52.0, 8.5, 1920, 1080],
      [5.2913, 52.1326, 7.2, 1440, 900],
    ];

    for (const [lng, lat, zoom, w, h] of testCases) {
      const first = constrainNetherlandsCamera(lng, lat, zoom, w, h);
      const second = constrainNetherlandsCamera(
        first.lng,
        first.lat,
        first.zoom,
        w,
        h,
      );
      expect(second.lng).toBeCloseTo(first.lng, 10);
      expect(second.lat).toBeCloseTo(first.lat, 10);
      expect(second.zoom).toBeCloseTo(first.zoom, 10);
    }

    // Sanity check: default center is strictly inside the envelope
    expect(isPointInNetherlandsEnvelope(5.2913, 52.1326)).toBe(true);
  });
});
