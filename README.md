# Laadpaal.io — Openbare Laadpalen Nederland

Deze website is live te bezoeken op [https://laadpaal.io](https://laadpaal.io).

Een open-source Single Page Application (SPA) voor GitHub Pages die openbare EV-laadlocaties in Nederland toont met live beschikbaarheid via **NDW DOT-NL**, gebouwd met **MapLibre GL JS + OpenFreeMap (OpenStreetMap)** en **Material 3 Expressive** (`@m3e/web` + `@m3e/react`).

## Local development

```bash
npm install
npm run build:clusters   # Generates public/data/clusters/ from the current NDW bulk-dataset
npm run dev
```

## Testing & building

```bash
npm run typecheck
npm test
npm run build   # Builds SPA + static Dutch city SEO pages & sitemap.xml in dist/
```

## Deploying Cloudflare Worker

1. Change `ALLOWED_ORIGINS` in [worker/wrangler.toml](worker/wrangler.toml) to your own origin URL.
2. Deploy the Worker on Cloudflare:
   - **Automatically via GitHub Actions:** In your Github repository under **Settings → Secrets and variables → Actions → Secrets** add the secrets `CLOUDFLARE_API_TOKEN` (with *Edit Cloudflare Workers*-permissions) and `CLOUDFLARE_ACCOUNT_ID`. The workflow in [.github/workflows/deploy-worker.yml](.github/workflows/deploy-worker.yml) tests and deploys the worker automatically when changes are made to `worker/`, `shared/` or `tsconfig.worker.json` on `main`/`master` (and can be manually triggered via **workflow_dispatch**).
   - **Manually (local):**
     ```bash
     npm run worker:deploy
     ```
3. Set the `VITE_TILE_API_BASE` variable to the URL of your worker.

## Sources & Open-Source Licenses

- Charging point data: [NDW DOT-NL](https://docs.ndw.nu/) (Open Data)
- Map data: &copy; [OpenStreetMap](https://www.openstreetmap.org/copyright)-contributors (ODbL) via [OpenFreeMap](https://openfreemap.org/) and [MapLibre GL JS](https://maplibre.org/) (BSD-3-Clause).
- Address lookup: [PDOK Locatieserver](https://api.pdok.nl/) (CC0)
- UI-components: [M3E (`@m3e/web`, `@m3e/react`, `@m3e/icons`)](https://github.com/matraic/m3e) (MIT)
- Spatial clustering: [Supercluster](https://github.com/mapbox/supercluster) (ISC)
