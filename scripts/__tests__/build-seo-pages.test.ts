import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  type CityStatsDataset,
  DUTCH_CITIES,
  DUTCH_CITIES_BY_SLUG,
} from '../../shared/dutchCities.ts';
import { isPointInNetherlands } from '../../shared/nlBoundary.ts';
import type { ClusterMeta } from '../build-clusters.ts';
import {
  buildSeoArtifacts,
  renderAboutHtml,
  renderCityDetailHtml,
  renderCityIndexHtml,
  renderSitemapXml,
} from '../build-seo-pages.ts';

const SAMPLE_META: ClusterMeta = {
  generatedAt: '2026-11-28T12:36:05.901Z',
  sourceUrl: 'https://opendata.ndw.nu/charging_point_locations.geojson.gz',
  totalLocations: 75142,
  totalConnectors: 192429,
  fastDcLocations: 1563,
  minZoom: 5,
  maxZoom: 13,
  liveMinZoom: 14,
};

function makeSampleCityStats(): CityStatsDataset {
  const cities: CityStatsDataset['cities'] = {};
  for (const city of DUTCH_CITIES) {
    cities[city.slug] = {
      slug: city.slug,
      totalLocations: city.slug === 'amsterdam' ? 4120 : 120,
      totalConnectors: city.slug === 'amsterdam' ? 8940 : 280,
      fastDcLocations: city.slug === 'amsterdam' ? 48 : 4,
      maxPowerKw: city.slug === 'amsterdam' ? 300 : 150,
      type2Locations: city.slug === 'amsterdam' ? 4070 : 116,
      ccsLocations: city.slug === 'amsterdam' ? 48 : 4,
      chademoLocations: city.slug === 'amsterdam' ? 12 : 1,
    };
  }
  return {
    generatedAt: SAMPLE_META.generatedAt,
    cities,
  };
}

function extractJsonLd(html: string): unknown {
  const match = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  );
  if (!match) {
    throw new Error('Missing JSON-LD script block');
  }
  return JSON.parse(match[1]);
}

describe('DUTCH_CITIES dataset', () => {
  it('has unique slugs, valid nearbySlugs, and coordinates inside the Netherlands', () => {
    const slugs = new Set<string>();
    for (const city of DUTCH_CITIES) {
      expect(slugs.has(city.slug)).toBe(false);
      slugs.add(city.slug);
      expect(isPointInNetherlands(city.lon, city.lat)).toBe(true);
      expect(city.mapZoom).toBeGreaterThanOrEqual(13.5);
      for (const nearby of city.nearbySlugs) {
        expect(DUTCH_CITIES_BY_SLUG.has(nearby)).toBe(true);
        expect(nearby).not.toBe(city.slug);
      }
    }
  });
});

describe('build-seo-pages renderers', () => {
  it('renders valid HTML, canonical URLs, deep-links, and parseable JSON-LD', () => {
    const cityStats = makeSampleCityStats();

    const indexHtml = renderCityIndexHtml(SAMPLE_META, cityStats);
    expect(indexHtml).toContain('<link rel="canonical" href="https://laadpaal.io/laadpalen/" />');
    expect(indexHtml).toContain('75.142');
    expect(indexHtml).toContain('/laadpalen/amsterdam/');
    expect(() => extractJsonLd(indexHtml)).not.toThrow();

    const amsterdam = DUTCH_CITIES_BY_SLUG.get('amsterdam')!;
    const amsterdamHtml = renderCityDetailHtml(
      amsterdam,
      cityStats.cities.amsterdam,
      SAMPLE_META,
    );
    expect(amsterdamHtml).toContain('<title>Laadpalen in Amsterdam');
    expect(amsterdamHtml).toContain(
      '<link rel="canonical" href="https://laadpaal.io/laadpalen/amsterdam/" />',
    );
    expect(amsterdamHtml).toContain('/?lat=52.3676&amp;lon=4.9041&amp;z=13.8');
    expect(amsterdamHtml).toContain('/?lat=52.3676&amp;lon=4.9041&amp;z=13.8&amp;fast=1');
    expect(amsterdamHtml).toContain('4.120');
    expect(() => extractJsonLd(amsterdamHtml)).not.toThrow();

    const aboutHtml = renderAboutHtml(SAMPLE_META);
    expect(aboutHtml).toContain('<link rel="canonical" href="https://laadpaal.io/over/" />');
    expect(() => extractJsonLd(aboutHtml)).not.toThrow();

    const sitemap = renderSitemapXml(SAMPLE_META.generatedAt);
    expect(sitemap).toContain('<loc>https://laadpaal.io/</loc>');
    expect(sitemap).toContain('<loc>https://laadpaal.io/laadpalen/</loc>');
    expect(sitemap).toContain('<loc>https://laadpaal.io/over/</loc>');
    expect(sitemap).toContain('<lastmod>2026-11-28</lastmod>');
    for (const city of DUTCH_CITIES) {
      expect(sitemap).toContain(`<loc>https://laadpaal.io/laadpalen/${city.slug}/</loc>`);
    }
  });

  it('falls back cleanly to z13.json when cities.json is absent', async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'laadpaal-seo-'));
    const dataDir = path.join(tempRoot, 'data');
    const distDir = path.join(tempRoot, 'dist');
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(path.join(dataDir, 'meta.json'), JSON.stringify(SAMPLE_META));
    await fs.writeFile(
      path.join(dataDir, 'z13.json'),
      JSON.stringify([[4.9041, 52.3676, 50, 120, 4, 14]]),
    );

    const { writtenFiles } = await buildSeoArtifacts({ dataDir, distDir });
    expect(writtenFiles.length).toBe(DUTCH_CITIES.length + 3);

    const amsterdamHtml = await fs.readFile(
      path.join(distDir, 'laadpalen', 'amsterdam', 'index.html'),
      'utf8',
    );
    expect(amsterdamHtml).toContain('Openbare laadpalen in Amsterdam');
    expect(amsterdamHtml).toContain('>50<');
  });
});
