export interface GeocoderSuggestion {
  id: string;
  label: string;
  type: string;
}

export interface GeocoderLocation {
  id: string;
  label: string;
  lat: number;
  lon: number;
  zoom: number;
}

const PDOK_BASE = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1';

export async function suggestDutchLocations(
  query: string,
  signal?: AbortSignal,
): Promise<GeocoderSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    q: trimmed,
    rows: '6',
    fq: 'type:(woonplaats OR weg OR adres OR postcode)',
  });

  const res = await fetch(`${PDOK_BASE}/suggest?${params.toString()}`, { signal });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    response?: { docs?: Array<{ id: string; weergavenaam: string; type: string }> };
  };

  return (data.response?.docs ?? []).map((doc) => ({
    id: doc.id,
    label: doc.weergavenaam,
    type: doc.type,
  }));
}

export async function lookupDutchLocation(
  id: string,
  signal?: AbortSignal,
): Promise<GeocoderLocation | null> {
  const params = new URLSearchParams({ id });
  const res = await fetch(`${PDOK_BASE}/lookup?${params.toString()}`, { signal });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    response?: {
      docs?: Array<{
        id: string;
        weergavenaam: string;
        type: string;
        centroide_ll?: string;
      }>;
    };
  };

  const doc = data.response?.docs?.[0];
  if (!doc?.centroide_ll) return null;

  // Format: "POINT(5.1214201 52.0907374)"
  const match = doc.centroide_ll.match(/POINT\(([-\d.]+)\s+([-\d.]+)\)/);
  if (!match) return null;

  const lon = Number.parseFloat(match[1]);
  const lat = Number.parseFloat(match[2]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;

  const zoom = doc.type === 'woonplaats' ? 14 : 16;

  return {
    id: doc.id,
    label: doc.weergavenaam,
    lat,
    lon,
    zoom,
  };
}
