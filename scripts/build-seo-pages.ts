import fs from 'node:fs/promises';
import path from 'node:path';
import {
  type CityChargingStats,
  type CityStatsDataset,
  DUTCH_CITIES,
  DUTCH_CITIES_BY_SLUG,
  type DutchCity,
} from '../shared/dutchCities.ts';
import { buildMapDeepLink } from '../src/lib/urlState.ts';
import {
  type ClusterMeta,
  type ClusterTuple,
  buildCityStatsFromClusterTuples,
} from './build-clusters.ts';

const SITE_ORIGIN = 'https://laadpaal.io';
const OG_IMAGE_URL = `${SITE_ORIGIN}/og-image.png`;

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

export function formatNumberNl(value: number): string {
  return new Intl.NumberFormat('nl-NL').format(value);
}

export function formatDateNl(isoDate: string): string {
  const ms = Date.parse(isoDate);
  if (!Number.isFinite(ms)) return 'recent';
  return new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Amsterdam',
  }).format(new Date(ms));
}

function formatLastModDate(isoDate: string): string {
  const ms = Date.parse(isoDate);
  if (!Number.isFinite(ms)) {
    return new Date().toISOString().slice(0, 10);
  }
  return new Date(ms).toISOString().slice(0, 10);
}

const SHARED_CSS = `
:root {
  color-scheme: light dark;
  --bg: #eff5f2;
  --surface: #ffffff;
  --surface-alt: #e3eae7;
  --text: #171d1b;
  --muted: #3f4946;
  --primary: #006b5e;
  --on-primary: #ffffff;
  --primary-container: #9ef2e2;
  --on-primary-container: #00201b;
  --outline: #bec9c5;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0f1513;
    --surface: #171d1b;
    --surface-alt: #252b2a;
    --text: #dde4e1;
    --muted: #bec9c5;
    --primary: #82d5c6;
    --on-primary: #003730;
    --primary-container: #005046;
    --on-primary-container: #9ef2e2;
    --outline: #3f4946;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: 'Roboto Flex', system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
}
a { color: var(--primary); text-decoration: none; }
a:hover { text-decoration: underline; }
.wrap {
  max-width: 980px;
  margin: 0 auto;
  padding: 20px 18px 56px;
}
.topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0 20px;
  border-bottom: 1px solid var(--outline);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 1.15rem;
  color: var(--text);
}
.brand img { border-radius: 8px; }
.nav {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 0.95rem;
  font-weight: 500;
}
.breadcrumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 0.88rem;
  color: var(--muted);
  margin: 18px 0 10px;
}
.hero {
  background: var(--surface);
  border: 1px solid var(--outline);
  border-radius: 20px;
  padding: 24px;
  margin: 12px 0 22px;
}
h1 {
  margin: 0 0 10px;
  font-size: clamp(1.5rem, 3vw, 2.15rem);
  line-height: 1.2;
}
h2 {
  margin: 28px 0 12px;
  font-size: 1.25rem;
}
.lead {
  margin: 0 0 18px;
  color: var(--muted);
  font-size: 1.02rem;
}
.cta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 11px 18px;
  border-radius: 999px;
  font-weight: 600;
  font-size: 0.95rem;
  border: 1px solid transparent;
}
.btn:hover { text-decoration: none; filter: brightness(0.96); }
.btn-primary {
  background: var(--primary);
  color: var(--on-primary);
}
.btn-secondary {
  background: var(--primary-container);
  color: var(--on-primary-container);
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 12px;
  margin: 18px 0 24px;
}
.stat-card {
  background: var(--surface);
  border: 1px solid var(--outline);
  border-radius: 16px;
  padding: 16px;
}
.stat-value {
  font-size: 1.55rem;
  font-weight: 700;
  color: var(--primary);
  line-height: 1.2;
}
.stat-label {
  font-size: 0.86rem;
  color: var(--muted);
  margin-top: 4px;
}
.card {
  background: var(--surface);
  border: 1px solid var(--outline);
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 16px;
}
.city-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
.city-card {
  display: block;
  background: var(--surface);
  border: 1px solid var(--outline);
  border-radius: 14px;
  padding: 14px 16px;
  color: var(--text);
}
.city-card:hover {
  text-decoration: none;
  border-color: var(--primary);
}
.city-card__name {
  font-weight: 700;
  font-size: 1.02rem;
}
.city-card__meta {
  font-size: 0.85rem;
  color: var(--muted);
  margin-top: 4px;
}
.pill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  padding: 0;
  margin: 10px 0 0;
}
.pill {
  background: var(--surface-alt);
  color: var(--text);
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 0.86rem;
  font-weight: 500;
}
footer {
  margin-top: 36px;
  padding-top: 18px;
  border-top: 1px solid var(--outline);
  font-size: 0.85rem;
  color: var(--muted);
}
`;

interface PageHeadOptions {
  title: string;
  description: string;
  canonicalUrl: string;
  jsonLd: unknown;
}

function renderDocument(opts: PageHeadOptions, bodyHtml: string): string {
  const escapedTitle = escapeHtml(opts.title);
  const escapedDescription = escapeHtml(opts.description);
  const escapedCanonical = escapeHtml(opts.canonicalUrl);

  return `<!doctype html>
<html lang="nl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapedTitle}</title>
    <meta name="description" content="${escapedDescription}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${escapedCanonical}" />
    <meta name="theme-color" content="#006B5E" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#171D1B" media="(prefers-color-scheme: dark)" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="nl_NL" />
    <meta property="og:site_name" content="Laadpaal.io" />
    <meta property="og:title" content="${escapedTitle}" />
    <meta property="og:description" content="${escapedDescription}" />
    <meta property="og:url" content="${escapedCanonical}" />
    <meta property="og:image" content="${OG_IMAGE_URL}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Laadpaal.io — Openbare laadpalen in Nederland" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapedTitle}" />
    <meta name="twitter:description" content="${escapedDescription}" />
    <meta name="twitter:image" content="${OG_IMAGE_URL}" />
    <style>${SHARED_CSS}</style>
    <script type="application/ld+json">${safeJsonLd(opts.jsonLd)}</script>
  </head>
  <body>
    <div class="wrap">
      <header class="topbar">
        <a class="brand" href="/">
          <img src="/favicon-32x32.png" alt="Laadpaal.io" width="28" height="28" />
          <span>Laadpaal.io</span>
        </a>
        <nav class="nav" aria-label="Hoofdnavigatie">
          <a href="/">Live kaart</a>
          <a href="/laadpalen/">Laadpalen per stad</a>
          <a href="/over/">Over &amp; FAQ</a>
        </nav>
      </header>
      <main>${bodyHtml}</main>
      <footer>
        <p>
          Laadpaal.io — Open-source kaart voor openbare laadpalen in Nederland. Gegevens via
          <a href="https://docs.ndw.nu/" target="_blank" rel="noreferrer">NDW DOT-NL</a> (Open Data).
          <a href="https://github.com/inukiwi/laadpaal-io" target="_blank" rel="noreferrer">Broncode op GitHub</a>.
        </p>
      </footer>
    </div>
  </body>
</html>
`;
}

function sortCitiesByLocations(
  cities: readonly DutchCity[],
  cityStats: CityStatsDataset,
): DutchCity[] {
  return [...cities].sort((a, b) => {
    const countA = cityStats.cities[a.slug]?.totalLocations ?? 0;
    const countB = cityStats.cities[b.slug]?.totalLocations ?? 0;
    if (countB !== countA) return countB - countA;
    return a.name.localeCompare(b.name, 'nl');
  });
}

export function renderCityIndexHtml(
  meta: ClusterMeta,
  cityStats: CityStatsDataset,
): string {
  const canonicalUrl = `${SITE_ORIGIN}/laadpalen/`;
  const title = 'Laadpalen per Stad in Nederland — Overzicht & Live Kaart | Laadpaal.io';
  const description = `Overzicht van ${formatNumberNl(meta.totalLocations)} openbare laadlocaties en ${formatNumberNl(meta.totalConnectors)} laadpunten in Nederland, inclusief ${formatNumberNl(meta.fastDcLocations)} snellaadlocaties (≥50 kW). Kies een stad voor de live kaart.`;
  const updatedLabel = formatDateNl(meta.generatedAt);
  const sortedCities = sortCitiesByLocations(DUTCH_CITIES, cityStats);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: 'nl',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Laadpalen per stad', item: canonicalUrl },
        ],
      },
    ],
  };

  const cityCardsHtml = sortedCities
    .map((city) => {
      const stats = cityStats.cities[city.slug];
      const locations = stats?.totalLocations ?? 0;
      const connectors = stats?.totalConnectors ?? 0;
      const fastDc = stats?.fastDcLocations ?? 0;
      return `
        <a class="city-card" href="/laadpalen/${escapeHtml(city.slug)}/">
          <div class="city-card__name">${escapeHtml(city.name)}</div>
          <div class="city-card__meta">${escapeHtml(city.province)}</div>
          <div class="city-card__meta">
            ${formatNumberNl(locations)} locaties &middot; ${formatNumberNl(connectors)} laadpunten${fastDc > 0 ? ` &middot; ${formatNumberNl(fastDc)} snelladers` : ''}
          </div>
        </a>`;
    })
    .join('\n');

  const bodyHtml = `
    <nav class="breadcrumbs" aria-label="Kruimelpad">
      <a href="/">Home</a>
      <span aria-hidden="true">/</span>
      <span>Laadpalen per stad</span>
    </nav>

    <section class="hero">
      <h1>Openbare laadpalen per stad in Nederland</h1>
      <p class="lead">
        Bekijk actuele overzichten van openbare laadlocaties, snelladers (&ge;50 kW) en stekkertypes
        per gemeente in Nederland. Klik op een stad om direct live beschikbaarheid op de kaart te openen.
      </p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/">Open landelijke live kaart</a>
        <a class="btn btn-secondary" href="/?fast=1">Filter op snelladers</a>
      </div>
    </section>

    <section class="stats-grid" aria-label="Landelijke totalen">
      <div class="stat-card">
        <div class="stat-value">${formatNumberNl(meta.totalLocations)}</div>
        <div class="stat-label">Openbare laadlocaties in NL</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${formatNumberNl(meta.totalConnectors)}</div>
        <div class="stat-label">Totaal aantal laadpunten</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${formatNumberNl(meta.fastDcLocations)}</div>
        <div class="stat-label">Snellaadlocaties (&ge;50 kW)</div>
      </div>
    </section>

    <h2>Kies een stad (${sortedCities.length} steden)</h2>
    <div class="city-grid">
      ${cityCardsHtml}
    </div>

    <p class="lead" style="margin-top:24px;font-size:0.88rem;">
      Overzicht bijgewerkt op ${escapeHtml(updatedLabel)} op basis van NDW DOT-NL open data.
    </p>
  `;

  return renderDocument({ title, description, canonicalUrl, jsonLd }, bodyHtml);
}

export function renderCityDetailHtml(
  city: DutchCity,
  stats: CityChargingStats,
  meta: ClusterMeta,
): string {
  const canonicalUrl = `${SITE_ORIGIN}/laadpalen/${city.slug}/`;
  const title = `Laadpalen in ${city.name} — Live Beschikbaarheid & Snelladers | Laadpaal.io`;
  const description = `Bekijk actuele beschikbaarheid van ${formatNumberNl(stats.totalLocations)} openbare laadlocaties en ${formatNumberNl(stats.totalConnectors)} laadpunten in ${city.name} (${city.province})${stats.fastDcLocations > 0 ? `, waaronder ${formatNumberNl(stats.fastDcLocations)} snellaadlocaties (≥50 kW)` : ''}.`;

  const liveMapHref = buildMapDeepLink({
    lat: city.lat,
    lon: city.lon,
    zoom: city.mapZoom,
  });
  const availableMapHref = buildMapDeepLink({
    lat: city.lat,
    lon: city.lon,
    zoom: city.mapZoom,
    onlyAvailable: true,
  });
  const fastMapHref = buildMapDeepLink({
    lat: city.lat,
    lon: city.lon,
    zoom: city.mapZoom,
    fastOnly: true,
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: 'nl',
        about: {
          '@type': 'City',
          name: city.name,
          containedInPlace: {
            '@type': 'AdministrativeArea',
            name: city.province,
          },
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Laadpalen per stad', item: `${SITE_ORIGIN}/laadpalen/` },
          { '@type': 'ListItem', position: 3, name: city.name, item: canonicalUrl },
        ],
      },
    ],
  };

  const hasConnectorBreakdown =
    stats.type2Locations > 0 ||
    stats.ccsLocations > 0 ||
    stats.chademoLocations > 0 ||
    stats.maxPowerKw > 0;

  const connectorBreakdownHtml = hasConnectorBreakdown
    ? `
      <section class="card">
        <h2 style="margin-top:0">Stekkertypes &amp; laadvermogen in ${escapeHtml(city.name)}</h2>
        <p style="margin:0;color:var(--muted)">
          Overzicht van beschikbare aansluitingen in de omgeving van ${escapeHtml(city.name)}.
        </p>
        <ul class="pill-list">
          ${stats.type2Locations > 0 ? `<li class="pill">Type 2 (AC): ${formatNumberNl(stats.type2Locations)} locaties</li>` : ''}
          ${stats.ccsLocations > 0 ? `<li class="pill">CCS2 (DC snelladen): ${formatNumberNl(stats.ccsLocations)} locaties</li>` : ''}
          ${stats.chademoLocations > 0 ? `<li class="pill">CHAdeMO: ${formatNumberNl(stats.chademoLocations)} locaties</li>` : ''}
          ${stats.maxPowerKw > 0 ? `<li class="pill">Hoogste gemelde vermogen: ${formatNumberNl(stats.maxPowerKw)} kW</li>` : ''}
        </ul>
      </section>`
    : '';

  const nearbyLinksHtml = city.nearbySlugs
    .map((slug) => DUTCH_CITIES_BY_SLUG.get(slug))
    .filter((nearby): nearby is DutchCity => Boolean(nearby))
    .map(
      (nearby) =>
        `<a class="pill" href="/laadpalen/${escapeHtml(nearby.slug)}/">Laadpalen ${escapeHtml(nearby.name)}</a>`,
    )
    .join('\n');

  const bodyHtml = `
    <nav class="breadcrumbs" aria-label="Kruimelpad">
      <a href="/">Home</a>
      <span aria-hidden="true">/</span>
      <a href="/laadpalen/">Laadpalen per stad</a>
      <span aria-hidden="true">/</span>
      <span>${escapeHtml(city.name)}</span>
    </nav>

    <section class="hero">
      <h1>Openbare laadpalen in ${escapeHtml(city.name)}</h1>
      <p class="lead">
        Zoek direct een vrije openbare laadpaal of snellader in ${escapeHtml(city.name)} (${escapeHtml(city.province)}).
        Open de interactieve kaart om per straat live bezetting, laadvermogen en stekkertype te bekijken.
      </p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${escapeHtml(liveMapHref)}">Open live kaart van ${escapeHtml(city.name)}</a>
        <a class="btn btn-secondary" href="${escapeHtml(availableMapHref)}">Alleen beschikbare palen</a>
        <a class="btn btn-secondary" href="${escapeHtml(fastMapHref)}">Snelladers (&ge;50 kW)</a>
      </div>
    </section>

    <section class="stats-grid" aria-label="Statistieken voor ${escapeHtml(city.name)}">
      <div class="stat-card">
        <div class="stat-value">${formatNumberNl(stats.totalLocations)}</div>
        <div class="stat-label">Openbare laadlocaties in ${escapeHtml(city.name)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${formatNumberNl(stats.totalConnectors)}</div>
        <div class="stat-label">Laadpunten totaal</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${formatNumberNl(stats.fastDcLocations)}</div>
        <div class="stat-label">Snellaadlocaties (&ge;50 kW)</div>
      </div>
    </section>

    ${connectorBreakdownHtml}

    <section class="card">
      <h2 style="margin-top:0">Hoe werkt live laden in ${escapeHtml(city.name)}?</h2>
      <p style="margin:0 0 10px;color:var(--muted)">
        Via de live kaart van Laadpaal.io zie je direct per laadlocatie in ${escapeHtml(city.name)} hoeveel aansluitingen
        momenteel vrij of bezet zijn. Je kunt filteren op vrije laadpalen, snelladers (&ge;50 kW) en stekkertype
        (Type 2, CCS2 of CHAdeMO), en met één klik navigeren naar het adres.
      </p>
      <p style="margin:0;color:var(--muted);font-size:0.88rem">
        Gegevens bijgewerkt op ${escapeHtml(formatDateNl(meta.generatedAt))} via NDW DOT-NL open data.
      </p>
    </section>

    ${nearbyLinksHtml
      ? `<section class="card">
      <h2 style="margin-top:0">Laadpalen in omliggende steden</h2>
      <div class="pill-list">${nearbyLinksHtml}</div>
    </section>`
      : ''
    }
  `;

  return renderDocument({ title, description, canonicalUrl, jsonLd }, bodyHtml);
}

export function renderAboutHtml(meta: ClusterMeta): string {
  const canonicalUrl = `${SITE_ORIGIN}/over/`;
  const title = 'Over Laadpaal.io — Live laadpalen data & FAQ';
  const description = `Lees hoe Laadpaal.io werkt met live NDW DOT-NL gegevens van ${formatNumberNl(meta.totalLocations)} openbare laadlocaties in Nederland, stekkertypes en privacy.`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: 'nl',
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Waar komen de live laadpaalgegevens op Laadpaal.io vandaan?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Alle locaties en actuele beschikbaarheidsstatussen zijn afkomstig uit de officiële open data van NDW DOT-NL (Nationaal Dataportaal Wegverkeer).',
            },
          },
          {
            '@type': 'Question',
            name: 'Hoe werkt de live beschikbaarheid?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Zodra je inzoomt op een wijk of straat haalt de kaart live gegevens per laadlocatie op, inclusief het aantal vrije en bezette aansluitingen en het maximale vermogen.',
            },
          },
          {
            '@type': 'Question',
            name: 'Welke stekkertypes kan ik filteren?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'In de live kaartweergave kun je direct filteren op beschikbare laadpalen, snelladers vanaf 50 kW en stekkertypes Type 2, CCS2 en CHAdeMO.',
            },
          },
        ],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Over & FAQ', item: canonicalUrl },
        ],
      },
    ],
  };

  const bodyHtml = `
    <nav class="breadcrumbs" aria-label="Kruimelpad">
      <a href="/">Home</a>
      <span aria-hidden="true">/</span>
      <span>Over &amp; FAQ</span>
    </nav>

    <section class="hero">
      <h1>Over Laadpaal.io &amp; veelgestelde vragen</h1>
      <p class="lead">
        Laadpaal.io is een snelle, reclamevrije en open-source kaart voor elektrische rijders in Nederland.
        Bekijk direct waar openbare laadpalen staan en welke aansluitingen op dit moment vrij zijn.
      </p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/">Open de live kaart</a>
        <a class="btn btn-secondary" href="/laadpalen/">Bekijk laadpalen per stad</a>
      </div>
    </section>

    <section class="card">
      <h2 style="margin-top:0">Waar komen de gegevens vandaan?</h2>
      <p>
        Laadlocaties en actuele statusupdates komen rechtstreeks uit de open dataset van
        <a href="https://docs.ndw.nu/" target="_blank" rel="noreferrer">NDW DOT-NL</a> (Nationaal Dataportaal Wegverkeer).
        De kaartachtergrond wordt geleverd via OpenStreetMap en OpenFreeMap, en adreszoeken verloopt via de PDOK Locatieserver.
      </p>
    </section>

    <section class="card">
      <h2 style="margin-top:0">Welke stekkertypes en laadsnelheden worden getoond?</h2>
      <p>
        Zodra je inzoomt op een stad of straat kun je filteren op <strong>Alleen beschikbaar</strong>,
        <strong>Snelladen (&ge;50 kW)</strong> en de gangbare stekkertypes <strong>Type 2</strong> (regulier AC laden),
        <strong>CCS2</strong> (DC snelladen) en <strong>CHAdeMO</strong>.
      </p>
    </section>

    <section class="card">
      <h2 style="margin-top:0">Privacy &amp; open source</h2>
      <p>
        Laadpaal.io plaatst geen trackingcookies of advertenties. Alleen je gekozen thema (licht/donker) wordt lokaal
        in je browser bewaard. De volledige broncode is openbaar beschikbaar onder de MIT-licentie op
        <a href="https://github.com/inukiwi/laadpaal-io" target="_blank" rel="noreferrer">GitHub</a>.
      </p>
    </section>
  `;

  return renderDocument({ title, description, canonicalUrl, jsonLd }, bodyHtml);
}

export function renderSitemapXml(generatedAt: string): string {
  const lastmod = formatLastModDate(generatedAt);
  const entries: Array<{ loc: string; changefreq: string; priority: string }> = [
    { loc: `${SITE_ORIGIN}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${SITE_ORIGIN}/laadpalen/`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${SITE_ORIGIN}/over/`, changefreq: 'monthly', priority: '0.6' },
    ...DUTCH_CITIES.map((city) => ({
      loc: `${SITE_ORIGIN}/laadpalen/${city.slug}/`,
      changefreq: 'weekly',
      priority: '0.8',
    })),
  ];

  const urlsXml = entries
    .map(
      (entry) => `  <url>
    <loc>${escapeHtml(entry.loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>
`;
}

export async function buildSeoArtifacts(options?: {
  dataDir?: string;
  distDir?: string;
}): Promise<{ writtenFiles: string[] }> {
  const dataDir = path.resolve(options?.dataDir ?? 'public/data/clusters');
  const distDir = path.resolve(options?.distDir ?? 'dist');

  const metaRaw = await fs.readFile(path.join(dataDir, 'meta.json'), 'utf8');
  const meta = JSON.parse(metaRaw) as ClusterMeta;

  let cityStats: CityStatsDataset;
  try {
    const citiesRaw = await fs.readFile(path.join(dataDir, 'cities.json'), 'utf8');
    cityStats = JSON.parse(citiesRaw) as CityStatsDataset;
  } catch {
    const z13Raw = await fs.readFile(path.join(dataDir, 'z13.json'), 'utf8');
    const tuples = JSON.parse(z13Raw) as ClusterTuple[];
    cityStats = buildCityStatsFromClusterTuples(tuples, meta.generatedAt);
  }

  const writtenFiles: string[] = [];

  await fs.mkdir(path.join(distDir, 'laadpalen'), { recursive: true });
  const indexPath = path.join(distDir, 'laadpalen', 'index.html');
  await fs.writeFile(indexPath, renderCityIndexHtml(meta, cityStats), 'utf8');
  writtenFiles.push(indexPath);

  for (const city of DUTCH_CITIES) {
    const cityDir = path.join(distDir, 'laadpalen', city.slug);
    await fs.mkdir(cityDir, { recursive: true });
    const stats: CityChargingStats = cityStats.cities[city.slug] ?? {
      slug: city.slug,
      totalLocations: 0,
      totalConnectors: 0,
      fastDcLocations: 0,
      maxPowerKw: 0,
      type2Locations: 0,
      ccsLocations: 0,
      chademoLocations: 0,
    };
    const cityFile = path.join(cityDir, 'index.html');
    await fs.writeFile(cityFile, renderCityDetailHtml(city, stats, meta), 'utf8');
    writtenFiles.push(cityFile);
  }

  await fs.mkdir(path.join(distDir, 'over'), { recursive: true });
  const overPath = path.join(distDir, 'over', 'index.html');
  await fs.writeFile(overPath, renderAboutHtml(meta), 'utf8');
  writtenFiles.push(overPath);

  const sitemapPath = path.join(distDir, 'sitemap.xml');
  await fs.writeFile(sitemapPath, renderSitemapXml(meta.generatedAt), 'utf8');
  writtenFiles.push(sitemapPath);

  return { writtenFiles };
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(path.join('scripts', 'build-seo-pages.ts'));

if (isDirectExecution) {
  buildSeoArtifacts()
    .then(({ writtenFiles }) => {
      console.log(`Generated ${writtenFiles.length} SEO files (city pages, /over/, sitemap.xml).`);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
