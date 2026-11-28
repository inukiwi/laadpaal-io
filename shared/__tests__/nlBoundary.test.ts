import { describe, expect, it } from 'vitest';
import {
  isPointInNetherlands,
  isPointInNetherlandsEnvelope,
} from '../nlBoundary.ts';

describe('isPointInNetherlands', () => {
  it('accepts major Dutch cities, border towns, Maasvlakte 2, and Wadden Islands', () => {
    const insidePoints: Array<[string, number, number]> = [
      ['Amsterdam', 4.9041, 52.3676],
      ['Maastricht', 5.691, 50.8514],
      ['Vaals', 6.018, 50.77],
      ['Dinxperlo', 6.486, 51.8635],
      ['Winterswijk', 6.719, 51.971],
      ['Losser', 7.0352, 52.2371],
      ['Bad Nieuweschans', 7.204, 53.1805],
      ['Eemshaven', 6.833, 53.445],
      ['Maasvlakte 2', 4.0214, 51.9439],
      ['Cadzand', 3.409, 51.37],
      ['Putte NL', 4.3942, 51.3602],
      ['Texel', 4.7977, 53.0544],
      ['Vlieland', 5.07, 53.2968],
      ['Terschelling', 5.2189, 53.3596],
      ['Ameland', 5.7339, 53.4474],
      ['Schiermonnikoog', 6.161, 53.489],
    ];

    for (const [name, lon, lat] of insidePoints) {
      expect(isPointInNetherlands(lon, lat), `${name} should be inside NL`).toBe(true);
    }
  });

  it('rejects Belgium, Germany, offshore North Sea, and invalid coordinates', () => {
    const outsidePoints: Array<[string, number, number]> = [
      ['Null Island', 0, 0],
      ['Antwerp (BE)', 4.4025, 51.2194],
      ['Ghent (BE)', 3.7174, 51.0543],
      ['Hasselt (BE)', 5.3325, 50.9307],
      ['Dendermonde (BE)', 4.1093, 51.0375],
      ['Aachen (DE)', 6.0839, 50.7753],
      ['Vreden (DE)', 6.8004, 51.9973],
      ['Essen (DE)', 6.9359, 51.4309],
      ['North Sea off IJmuiden', 4.383, 52.418],
      ['North Sea off Callantsoog', 4.399, 52.8011],
      ['Vietnam GPS error', 106.8556, 10.9459],
      ['NaN', Number.NaN, 52.0],
    ];

    for (const [name, lon, lat] of outsidePoints) {
      expect(isPointInNetherlands(lon, lat), `${name} should be outside NL`).toBe(false);
    }
  });
});

describe('isPointInNetherlandsEnvelope', () => {
  it('covers mainland, Wadden Islands, and Wadden Sea while excluding neighboring countries', () => {
    const insidePoints: Array<[string, number, number]> = [
      ['Amsterdam', 4.9041, 52.3676],
      ['Vaals', 6.018, 50.77],
      ['Cadzand', 3.409, 51.37],
      ['Bad Nieuweschans', 7.204, 53.1805],
      ['Texel', 4.7977, 53.0544],
      ['Vlieland', 5.07, 53.2968],
      ['Terschelling', 5.2189, 53.3596],
      ['Ameland', 5.7339, 53.4474],
      ['Schiermonnikoog', 6.161, 53.489],
      ['Wadden Sea (between Harlingen and Terschelling)', 5.3, 53.25],
      ['IJsselmeer', 5.25, 52.7],
    ];

    for (const [name, lon, lat] of insidePoints) {
      expect(
        isPointInNetherlandsEnvelope(lon, lat),
        `${name} should be inside NL envelope`,
      ).toBe(true);
    }

    const outsidePoints: Array<[string, number, number]> = [
      ['Antwerp (BE)', 4.4025, 51.2194],
      ['Ghent (BE)', 3.7174, 51.0543],
      ['Brussels (BE)', 4.3517, 50.8503],
      ['Aachen (DE)', 6.0839, 50.7753],
      ['Düsseldorf (DE)', 6.7735, 51.2277],
      ['Cologne (DE)', 6.9603, 50.9375],
      ['Münster (DE)', 7.6261, 51.9607],
      ['Open North Sea', 3.5, 52.8],
      ['London (UK)', -0.1276, 51.5072],
    ];

    for (const [name, lon, lat] of outsidePoints) {
      expect(
        isPointInNetherlandsEnvelope(lon, lat),
        `${name} should be outside NL envelope`,
      ).toBe(false);
    }
  });
});
