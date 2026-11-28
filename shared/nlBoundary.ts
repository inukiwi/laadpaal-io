/**
 * Lightweight, zero-dependency polygon boundary for the European Netherlands
 * (mainland including Zeeuws-Vlaanderen, Zuid-Limburg, and Maasvlakte 2, plus
 * the inhabited Wadden Islands: Texel, Vlieland, Terschelling, Ameland, Schiermonnikoog).
 *
 * Used to exclude mislocated / cross-border charging points (Belgium, Germany,
 * North Sea offshore GPS errors, etc.) from static cluster datasets and map views.
 */

type Ring = ReadonlyArray<readonly [lon: number, lat: number]>;

export const NL_BBOX = {
  minLon: 3.3,
  maxLon: 7.25,
  minLat: 50.74,
  maxLat: 53.55,
} as const;

const NL_LAND_BORDER_AND_GRONINGEN_COAST: Ring = [
  // Zeeuws-Vlaanderen west (Cadzand / Sluis) going east along Belgian border
  [3.35, 51.38],
  [3.35, 51.27],
  [3.44, 51.23],
  [3.63, 51.25],
  [3.84, 51.2],
  [4.05, 51.21],
  [4.2, 51.25],
  [4.27, 51.35],
  // Putte (NL) -> Zundert -> Baarle -> Reusel -> Bergeijk -> Budel
  [4.41, 51.35],
  [4.44, 51.45],
  [4.55, 51.44],
  [4.66, 51.44],
  [4.76, 51.44],
  [4.85, 51.38],
  [4.96, 51.42],
  [5.1, 51.37],
  [5.19, 51.27],
  [5.38, 51.25],
  [5.54, 51.24],
  // Limburg west border (Weert -> Maas -> Maastricht -> Vaals)
  [5.64, 51.17],
  [5.8, 51.1],
  [5.72, 50.93],
  [5.64, 50.85],
  [5.68, 50.75],
  [5.85, 50.75],
  [6.03, 50.75],
  // Limburg east border with Germany (Kerkrade -> Sittard -> Roermond -> Venlo -> Bergen -> Lobith)
  [6.1, 50.86],
  [6.1, 50.92],
  [6.02, 50.99],
  [6.1, 51.05],
  [6.16, 51.17],
  [6.24, 51.37],
  [6.2, 51.51],
  [6.13, 51.65],
  [6.01, 51.76],
  [6.02, 51.85],
  [6.16, 51.84],
  // Gelderland & Overijssel border with Germany (Dinxperlo -> Winterswijk -> Losser -> Denekamp -> Hardenberg)
  [6.26, 51.85],
  [6.49, 51.85],
  [6.66, 51.9],
  [6.83, 51.96],
  [6.76, 52.04],
  [6.84, 52.14],
  [7.08, 52.23],
  [7.07, 52.35],
  [7.05, 52.43],
  [6.76, 52.47],
  [6.76, 52.57],
  [6.78, 52.63],
  // Drenthe & Groningen border with Germany (Schoonebeek -> Emmen -> Ter Apel -> Bad Nieuweschans -> Dollard)
  [7.07, 52.64],
  [7.1, 52.86],
  [7.22, 53.03],
  [7.23, 53.2],
  [7.22, 53.26],
  // Groningen Wadden coast (Delfzijl -> Eemshaven)
  [7.04, 53.32],
  [6.88, 53.46],
  [6.72, 53.47],
];

const NL_MAINLAND_WADDEN_COAST: Ring = [
  // Lauwersoog -> Harlingen -> Afsluitdijk
  [6.2, 53.43],
  [5.8, 53.41],
  [5.4, 53.28],
  [5.38, 53.07],
  [5.05, 52.96],
];

const NL_WADDEN_OUTER_ARC: Ring = [
  // Outer Wadden Island arc: Schiermonnikoog -> Ameland -> Terschelling -> Vlieland -> Texel
  [6.32, 53.52],
  [6.12, 53.5],
  [5.94, 53.48],
  [5.59, 53.47],
  [5.54, 53.46],
  [5.17, 53.41],
  [5.08, 53.33],
  [4.92, 53.28],
  [4.8, 53.19],
  [4.7, 53.07],
  [4.7, 52.99],
];

const NL_NORTH_SEA_COAST: Ring = [
  // Noord-Holland, Zuid-Holland (incl. Maasvlakte 2), Zeeland North Sea coast
  [4.71, 52.97],
  [4.66, 52.78],
  [4.54, 52.46],
  [4.38, 52.22],
  [4.1, 51.99],
  [3.96, 51.97],
  [3.99, 51.91],
  [3.83, 51.83],
  [3.65, 51.68],
  [3.43, 51.53],
  [3.52, 51.43],
  [3.35, 51.38],
];

const NL_MAINLAND_RING: Ring = [
  ...NL_LAND_BORDER_AND_GRONINGEN_COAST,
  ...NL_MAINLAND_WADDEN_COAST,
  ...NL_NORTH_SEA_COAST,
];

const NL_WADDEN_ISLAND_RINGS: ReadonlyArray<Ring> = [
  // Texel
  [
    [4.7, 52.99],
    [4.88, 53.01],
    [4.92, 53.18],
    [4.8, 53.19],
    [4.7, 53.07],
  ],
  // Vlieland
  [
    [4.87, 53.22],
    [5.1, 53.29],
    [5.08, 53.33],
    [4.92, 53.28],
  ],
  // Terschelling
  [
    [5.14, 53.34],
    [5.56, 53.41],
    [5.54, 53.46],
    [5.17, 53.41],
  ],
  // Ameland
  [
    [5.58, 53.43],
    [5.95, 53.44],
    [5.94, 53.48],
    [5.59, 53.47],
  ],
  // Schiermonnikoog
  [
    [6.11, 53.46],
    [6.34, 53.48],
    [6.32, 53.52],
    [6.12, 53.5],
  ],
];

/**
 * Single connected polygon enclosing the European Netherlands mainland,
 * IJsselmeer, Wadden Sea, and all inhabited Wadden Islands.
 *
 * Used for smooth map navigation constraints so users can pan seamlessly
 * between the mainland and the Wadden Islands without ever leaving the Netherlands.
 */
export const NL_ENVELOPE_RING: Ring = [
  ...NL_LAND_BORDER_AND_GRONINGEN_COAST,
  ...NL_WADDEN_OUTER_ARC,
  ...NL_NORTH_SEA_COAST,
];

function isPointInRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Returns true if `[lon, lat]` lies within the European Netherlands (mainland or Wadden Islands).
 */
export function isPointInNetherlands(lon: number, lat: number): boolean {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return false;
  if (
    lon < NL_BBOX.minLon ||
    lon > NL_BBOX.maxLon ||
    lat < NL_BBOX.minLat ||
    lat > NL_BBOX.maxLat
  ) {
    return false;
  }
  if (isPointInRing(lon, lat, NL_MAINLAND_RING)) return true;
  return NL_WADDEN_ISLAND_RINGS.some((ring) => isPointInRing(lon, lat, ring));
}

/**
 * Returns true if `[lon, lat]` lies within the unified Netherlands navigation envelope
 * (mainland, IJsselmeer, Wadden Sea, and Wadden Islands).
 */
export function isPointInNetherlandsEnvelope(lon: number, lat: number): boolean {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return false;
  if (
    lon < NL_BBOX.minLon ||
    lon > NL_BBOX.maxLon ||
    lat < NL_BBOX.minLat ||
    lat > NL_BBOX.maxLat
  ) {
    return false;
  }
  return isPointInRing(lon, lat, NL_ENVELOPE_RING);
}
