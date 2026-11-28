export interface DutchCity {
  slug: string;
  name: string;
  aliases?: readonly string[];
  province: string;
  lat: number;
  lon: number;
  radiusKm: number;
  mapZoom: number;
  nearbySlugs: readonly string[];
}

export interface CityChargingStats {
  slug: string;
  totalLocations: number;
  totalConnectors: number;
  fastDcLocations: number;
  maxPowerKw: number;
  type2Locations: number;
  ccsLocations: number;
  chademoLocations: number;
}

export interface CityStatsDataset {
  generatedAt: string;
  cities: Record<string, CityChargingStats>;
}

/**
 * Top Dutch cities/municipalities across all 12 provinces for weekly static SEO landing pages.
 * `mapZoom` is >= 13.5 (`LIVE_STATION_MIN_ZOOM`) so clicking through opens live NDW station data.
 */
export const DUTCH_CITIES: readonly DutchCity[] = [
  {
    slug: 'amsterdam',
    name: 'Amsterdam',
    province: 'Noord-Holland',
    lat: 52.3676,
    lon: 4.9041,
    radiusKm: 9.5,
    mapZoom: 13.8,
    nearbySlugs: ['amstelveen', 'zaanstad', 'haarlem', 'almere'],
  },
  {
    slug: 'rotterdam',
    name: 'Rotterdam',
    province: 'Zuid-Holland',
    lat: 51.9244,
    lon: 4.4777,
    radiusKm: 9.5,
    mapZoom: 13.8,
    nearbySlugs: ['schiedam', 'delft', 'dordrecht', 'den-haag'],
  },
  {
    slug: 'den-haag',
    name: 'Den Haag',
    aliases: ["'s-Gravenhage", 's-Gravenhage'],
    province: 'Zuid-Holland',
    lat: 52.0705,
    lon: 4.3007,
    radiusKm: 7.5,
    mapZoom: 13.8,
    nearbySlugs: ['delft', 'leiden', 'rotterdam', 'zoetermeer'],
  },
  {
    slug: 'utrecht',
    name: 'Utrecht',
    province: 'Utrecht',
    lat: 52.0907,
    lon: 5.1214,
    radiusKm: 7.5,
    mapZoom: 13.8,
    nearbySlugs: ['amersfoort', 'hilversum', 'gouda', 'amsterdam'],
  },
  {
    slug: 'eindhoven',
    name: 'Eindhoven',
    province: 'Noord-Brabant',
    lat: 51.4416,
    lon: 5.4697,
    radiusKm: 7.5,
    mapZoom: 13.8,
    nearbySlugs: ['helmond', 'tilburg', 's-hertogenbosch', 'venlo'],
  },
  {
    slug: 'groningen',
    name: 'Groningen',
    province: 'Groningen',
    lat: 53.2194,
    lon: 6.5665,
    radiusKm: 7.0,
    mapZoom: 13.8,
    nearbySlugs: ['assen', 'leeuwarden', 'emmen', 'zwolle'],
  },
  {
    slug: 'tilburg',
    name: 'Tilburg',
    province: 'Noord-Brabant',
    lat: 51.5606,
    lon: 5.0919,
    radiusKm: 7.0,
    mapZoom: 13.8,
    nearbySlugs: ['breda', 'eindhoven', 's-hertogenbosch', 'roosendaal'],
  },
  {
    slug: 'almere',
    name: 'Almere',
    province: 'Flevoland',
    lat: 52.3508,
    lon: 5.2647,
    radiusKm: 7.5,
    mapZoom: 13.8,
    nearbySlugs: ['amsterdam', 'hilversum', 'amersfoort', 'purmerend'],
  },
  {
    slug: 'breda',
    name: 'Breda',
    province: 'Noord-Brabant',
    lat: 51.5719,
    lon: 4.7683,
    radiusKm: 7.0,
    mapZoom: 13.8,
    nearbySlugs: ['tilburg', 'roosendaal', 'dordrecht', 's-hertogenbosch'],
  },
  {
    slug: 'nijmegen',
    name: 'Nijmegen',
    province: 'Gelderland',
    lat: 51.8126,
    lon: 5.8372,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['arnhem', 'oss', 'ede', 'venlo'],
  },
  {
    slug: 'apeldoorn',
    name: 'Apeldoorn',
    province: 'Gelderland',
    lat: 52.2112,
    lon: 5.9699,
    radiusKm: 7.5,
    mapZoom: 13.8,
    nearbySlugs: ['deventer', 'arnhem', 'zwolle', 'amersfoort'],
  },
  {
    slug: 'haarlem',
    name: 'Haarlem',
    province: 'Noord-Holland',
    lat: 52.3874,
    lon: 4.6462,
    radiusKm: 5.5,
    mapZoom: 14.0,
    nearbySlugs: ['amsterdam', 'amstelveen', 'zaanstad', 'alkmaar'],
  },
  {
    slug: 'arnhem',
    name: 'Arnhem',
    province: 'Gelderland',
    lat: 51.9851,
    lon: 5.8987,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['nijmegen', 'ede', 'apeldoorn', 'deventer'],
  },
  {
    slug: 'enschede',
    name: 'Enschede',
    province: 'Overijssel',
    lat: 52.2215,
    lon: 6.8937,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['hengelo', 'deventer', 'apeldoorn', 'zwolle'],
  },
  {
    slug: 'amersfoort',
    name: 'Amersfoort',
    province: 'Utrecht',
    lat: 52.1561,
    lon: 5.3878,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['utrecht', 'hilversum', 'ede', 'almere'],
  },
  {
    slug: 'zaanstad',
    name: 'Zaanstad',
    aliases: ['Zaandam', 'Koog aan de Zaan', 'Wormerveer', 'Krommenie', 'Assendelft'],
    province: 'Noord-Holland',
    lat: 52.4579,
    lon: 4.8136,
    radiusKm: 6.0,
    mapZoom: 13.8,
    nearbySlugs: ['amsterdam', 'purmerend', 'haarlem', 'alkmaar'],
  },
  {
    slug: 's-hertogenbosch',
    name: "'s-Hertogenbosch",
    aliases: ['Den Bosch', 's-Hertogenbosch'],
    province: 'Noord-Brabant',
    lat: 51.6978,
    lon: 5.3037,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['oss', 'tilburg', 'eindhoven', 'utrecht'],
  },
  {
    slug: 'zwolle',
    name: 'Zwolle',
    province: 'Overijssel',
    lat: 52.5168,
    lon: 6.083,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['deventer', 'apeldoorn', 'assen', 'almere'],
  },
  {
    slug: 'leiden',
    name: 'Leiden',
    province: 'Zuid-Holland',
    lat: 52.1601,
    lon: 4.497,
    radiusKm: 5.5,
    mapZoom: 14.0,
    nearbySlugs: ['den-haag', 'zoetermeer', 'alphen-aan-den-rijn', 'haarlem'],
  },
  {
    slug: 'leeuwarden',
    name: 'Leeuwarden',
    province: 'Friesland',
    lat: 53.2012,
    lon: 5.7999,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['groningen', 'assen', 'zwolle', 'hoorn'],
  },
  {
    slug: 'maastricht',
    name: 'Maastricht',
    province: 'Limburg',
    lat: 50.8514,
    lon: 5.691,
    radiusKm: 6.0,
    mapZoom: 14.0,
    nearbySlugs: ['venlo', 'eindhoven', 'helmond', 'nijmegen'],
  },
  {
    slug: 'dordrecht',
    name: 'Dordrecht',
    province: 'Zuid-Holland',
    lat: 51.8133,
    lon: 4.6901,
    radiusKm: 6.0,
    mapZoom: 13.8,
    nearbySlugs: ['rotterdam', 'breda', 'gouda', 'schiedam'],
  },
  {
    slug: 'zoetermeer',
    name: 'Zoetermeer',
    province: 'Zuid-Holland',
    lat: 52.0575,
    lon: 4.4931,
    radiusKm: 5.0,
    mapZoom: 14.0,
    nearbySlugs: ['den-haag', 'delft', 'leiden', 'gouda'],
  },
  {
    slug: 'ede',
    name: 'Ede',
    province: 'Gelderland',
    lat: 52.0485,
    lon: 5.6649,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['arnhem', 'amersfoort', 'nijmegen', 'apeldoorn'],
  },
  {
    slug: 'alphen-aan-den-rijn',
    name: 'Alphen aan den Rijn',
    province: 'Zuid-Holland',
    lat: 52.1292,
    lon: 4.6555,
    radiusKm: 5.5,
    mapZoom: 14.0,
    nearbySlugs: ['leiden', 'gouda', 'zoetermeer', 'utrecht'],
  },
  {
    slug: 'alkmaar',
    name: 'Alkmaar',
    province: 'Noord-Holland',
    lat: 52.6324,
    lon: 4.7534,
    radiusKm: 6.0,
    mapZoom: 13.8,
    nearbySlugs: ['hoorn', 'purmerend', 'zaanstad', 'haarlem'],
  },
  {
    slug: 'emmen',
    name: 'Emmen',
    province: 'Drenthe',
    lat: 52.7858,
    lon: 6.8976,
    radiusKm: 7.0,
    mapZoom: 13.8,
    nearbySlugs: ['assen', 'groningen', 'zwolle', 'hengelo'],
  },
  {
    slug: 'delft',
    name: 'Delft',
    province: 'Zuid-Holland',
    lat: 52.0116,
    lon: 4.3571,
    radiusKm: 4.5,
    mapZoom: 14.2,
    nearbySlugs: ['den-haag', 'rotterdam', 'schiedam', 'zoetermeer'],
  },
  {
    slug: 'venlo',
    name: 'Venlo',
    province: 'Limburg',
    lat: 51.3704,
    lon: 6.1724,
    radiusKm: 6.5,
    mapZoom: 13.8,
    nearbySlugs: ['eindhoven', 'helmond', 'nijmegen', 'maastricht'],
  },
  {
    slug: 'deventer',
    name: 'Deventer',
    province: 'Overijssel',
    lat: 52.255,
    lon: 6.1639,
    radiusKm: 6.0,
    mapZoom: 14.0,
    nearbySlugs: ['apeldoorn', 'zwolle', 'hengelo', 'arnhem'],
  },
  {
    slug: 'helmond',
    name: 'Helmond',
    province: 'Noord-Brabant',
    lat: 51.4793,
    lon: 5.657,
    radiusKm: 5.5,
    mapZoom: 14.0,
    nearbySlugs: ['eindhoven', 'venlo', 'oss', 'tilburg'],
  },
  {
    slug: 'amstelveen',
    name: 'Amstelveen',
    province: 'Noord-Holland',
    lat: 52.3081,
    lon: 4.8639,
    radiusKm: 4.5,
    mapZoom: 14.0,
    nearbySlugs: ['amsterdam', 'haarlem', 'hilversum', 'utrecht'],
  },
  {
    slug: 'hilversum',
    name: 'Hilversum',
    province: 'Noord-Holland',
    lat: 52.2292,
    lon: 5.1669,
    radiusKm: 5.5,
    mapZoom: 14.0,
    nearbySlugs: ['utrecht', 'almere', 'amersfoort', 'amstelveen'],
  },
  {
    slug: 'oss',
    name: 'Oss',
    province: 'Noord-Brabant',
    lat: 51.765,
    lon: 5.5181,
    radiusKm: 5.5,
    mapZoom: 14.0,
    nearbySlugs: ['s-hertogenbosch', 'nijmegen', 'helmond', 'eindhoven'],
  },
  {
    slug: 'hengelo',
    name: 'Hengelo',
    province: 'Overijssel',
    lat: 52.2659,
    lon: 6.7931,
    radiusKm: 5.5,
    mapZoom: 14.0,
    nearbySlugs: ['enschede', 'deventer', 'zwolle', 'emmen'],
  },
  {
    slug: 'purmerend',
    name: 'Purmerend',
    province: 'Noord-Holland',
    lat: 52.505,
    lon: 4.9597,
    radiusKm: 5.0,
    mapZoom: 14.0,
    nearbySlugs: ['zaanstad', 'amsterdam', 'hoorn', 'alkmaar'],
  },
  {
    slug: 'roosendaal',
    name: 'Roosendaal',
    province: 'Noord-Brabant',
    lat: 51.5308,
    lon: 4.4653,
    radiusKm: 5.5,
    mapZoom: 14.0,
    nearbySlugs: ['breda', 'tilburg', 'dordrecht', 'middelburg'],
  },
  {
    slug: 'schiedam',
    name: 'Schiedam',
    province: 'Zuid-Holland',
    lat: 51.9192,
    lon: 4.3889,
    radiusKm: 4.0,
    mapZoom: 14.2,
    nearbySlugs: ['rotterdam', 'delft', 'den-haag', 'dordrecht'],
  },
  {
    slug: 'gouda',
    name: 'Gouda',
    province: 'Zuid-Holland',
    lat: 52.0115,
    lon: 4.7105,
    radiusKm: 4.5,
    mapZoom: 14.2,
    nearbySlugs: ['alphen-aan-den-rijn', 'zoetermeer', 'rotterdam', 'utrecht'],
  },
  {
    slug: 'hoorn',
    name: 'Hoorn',
    province: 'Noord-Holland',
    lat: 52.6425,
    lon: 5.0597,
    radiusKm: 5.0,
    mapZoom: 14.0,
    nearbySlugs: ['alkmaar', 'purmerend', 'almere', 'leeuwarden'],
  },
  {
    slug: 'assen',
    name: 'Assen',
    province: 'Drenthe',
    lat: 52.9925,
    lon: 6.5649,
    radiusKm: 6.0,
    mapZoom: 14.0,
    nearbySlugs: ['groningen', 'emmen', 'zwolle', 'leeuwarden'],
  },
  {
    slug: 'middelburg',
    name: 'Middelburg',
    province: 'Zeeland',
    lat: 51.4988,
    lon: 3.6109,
    radiusKm: 6.0,
    mapZoom: 14.0,
    nearbySlugs: ['roosendaal', 'breda', 'dordrecht', 'rotterdam'],
  },
];

export const DUTCH_CITIES_BY_SLUG: ReadonlyMap<string, DutchCity> = new Map(
  DUTCH_CITIES.map((city) => [city.slug, city]),
);

const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface CompiledCityPatterns {
  city: DutchCity;
  patterns: RegExp[];
  maxAddressMatchKm: number;
}

const CITY_PATTERNS: readonly CompiledCityPatterns[] = DUTCH_CITIES.map((city) => {
  const names = [city.name, ...(city.aliases ?? [])];
  const patterns = names.map(
    (name) =>
      new RegExp(
        `(?:^|[^a-z0-9'\\-])${escapeRegex(name.toLowerCase())}(?=$|[^a-z0-9'\\-])`,
        'g',
      ),
  );
  return {
    city,
    patterns,
    maxAddressMatchKm: Math.max(city.radiusKm * 2.2, 20),
  };
});

function findLastPatternIndex(text: string, pattern: RegExp): number {
  pattern.lastIndex = 0;
  let lastIndex = -1;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    lastIndex = match.index;
  }
  return lastIndex;
}

/**
 * Matches a charging point `(lon, lat)` and optional NDW `address` string to one of `DUTCH_CITIES`.
 * Address matching requires whole-word boundary matching and a distance cap so street names like
 * "Amsterdamseweg 5, Arnhem" are never misattributed to Amsterdam.
 */
export function matchCityForPoint(
  lon: number,
  lat: number,
  address?: string | null,
): DutchCity | null {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;

  const trimmedAddress = address?.trim().toLowerCase();
  if (trimmedAddress) {
    let bestCity: DutchCity | null = null;
    let bestPos = -1;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const entry of CITY_PATTERNS) {
      const dist = haversineKm(lat, lon, entry.city.lat, entry.city.lon);
      if (dist > entry.maxAddressMatchKm) continue;

      for (const pattern of entry.patterns) {
        const pos = findLastPatternIndex(trimmedAddress, pattern);
        if (pos > bestPos || (pos === bestPos && pos >= 0 && dist < bestDist)) {
          bestPos = pos;
          bestDist = dist;
          bestCity = entry.city;
        }
      }
    }

    if (bestCity) {
      return bestCity;
    }
  }

  let nearest: DutchCity | null = null;
  let nearestDist = Number.POSITIVE_INFINITY;

  for (const city of DUTCH_CITIES) {
    const dist = haversineKm(lat, lon, city.lat, city.lon);
    if (dist <= city.radiusKm && dist < nearestDist) {
      nearest = city;
      nearestDist = dist;
    }
  }

  return nearest;
}
