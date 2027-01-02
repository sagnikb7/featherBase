# FeatherBase

**Know every bird of the Indian subcontinent — online or completely offline.**

FeatherBase is a fast, editorial field guide to Indian birds. Explore daily-curated plumage palettes, ecological insights, and avian families; inspect verified field marks, biometrics, and confusion species; and share archival collector cards. Built with Vue 3, Express 5, and MongoDB.

[Open Live App](https://featherbase.netlify.app) · [![Hosted on Netlify](https://img.shields.io/badge/Hosted%20on-Netlify-16735F?logo=netlify&logoColor=white)](https://featherbase.netlify.app)

![FeatherBase dark-theme mobile showcase: Field Index, Species guide with plumage swatches, and Settings](docs/screenshots/mobile-preview.png)

*Captured in Dark mode (`390 × 844` @ 2x). Full-size screens: [Field Index](docs/screenshots/mobile-field-index.png) · [Species Guide](docs/screenshots/mobile-species.png) · [Settings](docs/screenshots/mobile-settings.png).*

---

## Section Guide

1. [What's Inside](#1-whats-inside)
2. [Install as an App (PWA)](#2-install-as-an-app-pwa)
3. [Quick Start (Local Development)](#3-quick-start-local-development)
4. [Self-Host Offline with Docker](#4-self-host-offline-with-docker)
5. [Project Layout & Documentation](#5-project-layout--documentation)
6. [Development, Testing & Quality Gates](#6-development-testing--quality-gates)
7. [Configuration & Bird Data Reference](#7-configuration--bird-data-reference)

---

## 1. What's Inside

- **Daily Discover Home (`00:00 UTC` Edition)** — Open FeatherBase each day to explore **Bird of the Day**, a **Primary Plumage Spotlight** (such as *Sapphire, Cobalt & Violet* or *Emerald & Canopy Green*), an interactive **Field Insight** breakdown (dietary guilds, migration, IUCN Red List, sanctuaries, habitats, and body size extremes), an **Explore Family** natural-history spotlight, and **Sole Representatives in India** — or tap **`All`** anytime for the complete `#0001..` serial Field Index.
- **650 Verified Indian Species (`fb-pipeline-v3.0`)** — Backed by **2,575 optimized photographs** across **647** photographed taxa (`#0001–#0650`), with full taxonomic lineage, voice/juvenile field notes, and resolved **Similar in India** lookalikes.
- **Field-Ready Species Monographs** — Plumage color swatches, 20 grouped Phosphor diet icons, a 5-step size scale with tabular `DM Mono` biometrics, and unified raised-surface tooltips explaining conservation status, geographic range size, seasonal movement, and avian **Order** / **Family** traits.
- **Collector Share Cards** — Theme-independent `1260 × 1760` archival PNG cards with rarity-tiered mats, ready for native mobile share sheets or WhatsApp. Sharing Bird of the Day unlocks the **Midnight** theme.
- **Offline-First PWA & Self-Hostable Docker Stack** — Smart Service Worker caching, self-hosted fonts (`Newsreader`, `Manrope`, `DM Mono`), `144px` WebP list thumbnails, and 100% air-gapped Docker support.

---

## 2. Install as an App (PWA)

- **Desktop / Android (Chrome, Edge, Brave)**: Open FeatherBase and select **Install** from the banner or browser address bar.
- **iPhone / iPad (Safari)**: Tap **Share → Add to Home Screen** (leave **Open as Web App** enabled).

Installed sessions open offline using cached shell assets and previously viewed bird records. When a new release is deployed, FeatherBase preloads matching assets in the background and updates cleanly on your next visit (or via the **Reload** prompt in browser tabs).

---

## 3. Quick Start (Local Development)

**Prerequisites:** Node.js `>= 22.13` and `pnpm@10.34.5` (`corepack enable`).

1. **Install root and frontend dependencies:**
   ```bash
   pnpm install --frozen-lockfile
   pnpm --dir web install --frozen-lockfile
   ```
2. **Configure environment:** Copy `.env.template` to `.env` (gitignored) and set `MONGO_DB` to your local or development MongoDB instance.
3. **Start backend + frontend together:**
   ```bash
   pnpm dev
   ```
   Open **[http://localhost:8418](http://localhost:8418)**. The frontend needs only bird data and photos, not Express or MongoDB, so `pnpm dev:FE` is enough to work on it.

---

## 4. Self-Host Offline with Docker

FeatherBase runs **100% offline** in Docker Compose with `mongo:7`, self-hosted fonts, and local bird photographs.

### Prerequisites
- Docker Desktop or OrbStack (Compose v2)
- Local database snapshot in `data/local-dump/latest/` (`pnpm db:sync-local` or `pnpm db:dump` mirrors Atlas locally)
- The images repository cloned next to this one as `../birdImages` (`git clone https://github.com/sagnikb7/featherbase-images.git ../birdImages`). It holds the photos and the bird data; use `BIRD_IMAGES_DIR` and `BIRD_DATA_DIR` if it lives elsewhere. `pnpm dev` reads the same folders. Neither uses the CDN

### Lifecycle Commands

```bash
pnpm db:sync-local    # Mirror latest Atlas records → data/local-dump/latest/ + local MongoDB
pnpm docker:up        # Build offline web bundle and start mongo + app on http://localhost:8888
pnpm docker:down      # Stop containers (preserves mongo_data volume)
pnpm docker:reset-db  # Wipe mongo_data volume and re-seed from scratch
```

- **Automatic Dump Reconciliation (`AUTO_SYNC_LOCAL_DUMP=true`):** Whenever you refresh `data/local-dump/latest/` with `pnpm db:sync-local` or `pnpm db:dump`, starting or restarting the Docker `app` container automatically compares `manifest.json` (`syncedAt`) against Docker MongoDB, mirrors updated `birds` and `meta` documents, and flushes the API cache — no manual volume wipe required.
- **Local Pipeline Dashboard:** Available on loopback at [http://localhost:8888/pipeline](http://localhost:8888/pipeline) when `ENABLE_PIPELINE_DOC=true` (never exposed on public hosts or Netlify).
- **Air-Gapped Portable Image (JPEGs baked in):**
  ```bash
  docker build --target portable --build-context birdimages=../birdImages -t featherbase:offline .
  ```

### Local Docker vs. Cloud Cold/Warm Latency

Measured across 5 steady-state runs (`cache: 'no-store'`) on macOS + OrbStack (`mongo:7`):

#### Before `0.10.0` (Express API + Serverless Functions + GitHub Pages JPEGs)

| Endpoint / Asset | Payload | Local Docker (avg) | Live Netlify + CDN (avg) | Speedup |
| --- | ---: | ---: | ---: | ---: |
| `/_health` | 15 B | **1.9 ms** | 384.6 ms | **~202×** |
| `/v1.0/birds` (list) | 1.5 KB | **6.8 ms** | 576.6 ms | **~85×** |
| `/v1.0/birds?search=eagle` | 1.5 KB | **13.3 ms** | 592.7 ms | **~45×** |
| `/v1.0/birds/1` (detail + meta) | 3.6 KB | **8.6 ms** | 2,072.9 ms *(~119 ms warm)* | **~241×** |
| `/v1.0/birds/groups` | 2.2 KB | **9.6 ms** | 108.3 ms | **~11×** |
| Bird photo JPEG (`#1`) | 22.4 KB | **5.4 ms** | 96.5 ms | **~18×** |
| Bird list WebP thumb (`#1`) | **846 B** | **4.5 ms** | 80.4 ms | **~26.5× smaller** |

#### After `0.10.1` (Static JSON + Browser Search + AviCommons CDN)

| Endpoint / Asset | Local Payload | Local Docker (avg) | Cloud Payload (decoded / wire) | Live Cloud / CDN (avg) | Cloud Improvement vs. Pre-`0.10.0` |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/_health` | 15 B | **3.1 ms** | 15 B | 357.3 ms | *(unused by frontend)* |
| `catalog.json` *(800 spp; powers list, search, Discover)* | 546.2 KB | **11.0 ms** | 546.2 KB / **86.2 KB gz** | **99.0 ms** *(once; then 0 ms in-browser)* | **~5.8× faster** first load, **0 ms** per search |
| `birds/1.json` *(detail)* | 2.8 KB | **5.4 ms** | 2.8 KB / **1.3 KB gz** | **8.7 ms** | **~238× faster** vs cold *(~13.7× vs warm)* |
| `birds.json` *(all 800; background SW install)* | 2.1 MB | **17.4 ms** | 2.1 MB / **378.1 KB gz** | **410.0 ms** | *(deferred 3 s after load)* |
| Photo `#1` *(local JPG / AviCommons `480px`)* | 19.8 KB | **6.4 ms** | 31.8 KB *(180 d cache)* | **64.1 ms** | **~1.5× faster** |
| Thumb `#1` *(local `.webp` / AviCommons `160px`)* | **846 B** | **3.2 ms** | 4.8 KB *(180 d cache)* | **19.2 ms** | **~4.2× faster** |

---

## 5. Project Layout & Documentation

| Directory / File | Purpose |
| --- | --- |
| [`src/`](src/) | Express 5 routes, Joi validators, catalog/discover/glossary services, Mongoose models, and CLI scripts |
| [`web/`](web/) | Vue 3 pages, components (`DiscoverHome`, `BirdV3Monograph`, `FieldTooltip`, `BirdListRow`), tokens/CSS, and PWA service worker |
| [`data/`](data/) & [`DataCollector/`](DataCollector/) | Bird batches, [`taxonomy_glossary.json`](data/taxonomy_glossary.json), local DB snapshots (gitignored), and eBird taxonomy references |
| [`netlify/`](netlify/) & [`render.yaml`](render.yaml) | Serverless Netlify Function wrapper and standalone Render deployment config |

### Deep-Dive Guides
- **[Feature Map](docs/FEATURES.md)** — Every user-facing feature mapped to its exact source files and tests.
- **[API Contract](docs/API.md)** — Endpoints, search ranking, discovery facet query parameters, and caching headers.
- **[Design System](docs/DESIGN.md)** — Typography, Light/Dark/Midnight color tokens, WCAG 2.2 AA contrast rules, and share cards.
- **[Homepage Discover Plan](docs/HOMEPAGE_DISCOVER_PLAN.md)** — Daily UTC module logic and the `#651–1394` full-checklist expansion playbook.
- **[Bird Data Playbook](docs/AI_WORKFLOWS.md)** & **[Product Roadmap](docs/ROADMAP.md)** — Provenance workflows and upcoming phases.
- **[AI Agent Guide](AGENTS.md)** — Workflow, boundaries, quality gates, and release steps for coding agents.

---

## 6. Development, Testing & Quality Gates

All automated test suites run deterministically using fixtures and fixed UTC clocks — **no live MongoDB or credentials required**.

| Command | What it runs |
| --- | --- |
| `pnpm check` | Full CI gate: backend & frontend lint, `vue-tsc` typecheck, Node + Vitest suites, and production Vite build |
| `pnpm test` | Both backend (`pnpm test:backend`) and frontend (`pnpm test:frontend`) test suites |
| `pnpm lint` | ESLint across backend (`src/`, `index.js`, `netlify/`) and frontend (`web/`) |
| `pnpm typecheck` | Vue + TypeScript strict check (`vue-tsc --noEmit`) |
| `pnpm quality:gate` | Fallow architecture cycle check and zero-new-duplication gate |
| `pnpm quality:diff --base main` | Fallow delta audit against `main` |
| `pnpm thumbs:generate` | Generate `144px` WebP list thumbnails (`../birdImages/assets/images/thumbs/<serial>.webp`, requires `cwebp`) |

---

## 7. Configuration & Bird Data Reference

### Environment Variables

| Variable | Location | Default / Options | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | Root `.env` / Host | `development` (`production`, `test`, `local`, `ci`) | Express runtime environment |
| `PORT` | Root `.env` / Host | `8888` | Express HTTP port |
| `MONGO_DB` | Root `.env` / Host | *(required in dev/prod)* | Primary MongoDB connection URI |
| `LOCAL_MONGO_DB` | Root `.env` | `mongodb://localhost:27017/featherBase` | Local loopback MongoDB target for `pnpm db:sync-local` |
| `AUTO_SYNC_LOCAL_DUMP` | Docker / Root `.env` | `false` (`true` in `docker-compose.yml`) | Reconciles local/Docker MongoDB automatically when `data/local-dump/latest/manifest.json` changes |
| `DISABLE_HTTPS_UPGRADE` | Docker / Root `.env` | `false` (`true` in Docker) | Disables CSP `upgrade-insecure-requests` for plain-HTTP local/LAN Docker serving |
| `ENABLE_PIPELINE_DOC` | Docker / Root `.env` | `false` (`true` in Docker) | Enables loopback-only `/pipeline` dashboard |
| `BIRD_IMAGES_DIR` | Shell / Root `.env` | `../birdImages/assets/images/optimised_birds` | Host directory bind-mounted to `/app/public/images/birds:ro` in Docker |
| `BIRD_THUMBS_DIR` | Shell / Root `.env` | `../birdImages/assets/images/thumbs` | Host directory bind-mounted to `/app/public/images/thumbs:ro` in Docker |
| `VITE_IMAGE_SOURCE` | `web/.env.local` / Build arg | `github` (`local` in dev & Docker, `avicommons` on Netlify) | **Single media source switch** (`web/src/config/imageSources.json`): `local`, `github`, or `avicommons` |
| `VITE_ASSETS_BASE_URL` | `web/.env.local` / Build env | *(empty: GitHub Pages)* | Optional host override when the images repository is published somewhere other than GitHub Pages |
| `BIRD_DATA_DIR` | Shell / Root `.env` | `../birdImages/data` | Host directory with `catalog.json` and `birds.json`, used by Docker and `pnpm dev` |
| `CORS_ORIGIN` | Root `.env` / Host | *(empty: disabled)* | Frontend origin allowed to call the API cross-origin, e.g. `https://birds.example.com`. |

### Versioning & Data Maintenance Notes
- **App Releases:** Root [`package.json`](package.json) drives **Settings → About**, paired with [`CHANGELOG.md`](CHANGELOG.md) and annotated `v<version>` Git tags.
- **650-Species Snapshot Maps (Extend Incrementally for `#651–1394`):**
  - **Plumage swatches** ([`web/src/utils/plumageColors.ts`](web/src/utils/plumageColors.ts)): Maps all 29 normalized plumage colors in `#1–650` to natural hex dots (with neutral fallback `#9aa1a8`).
  - **Diet food icons** ([`web/src/utils/dietIcons.ts`](web/src/utils/dietIcons.ts)): Maps all 387 normalized diet items across `#1–650` into 20 Phosphor icon groups. Diff and append only newly introduced diet strings as `#651–1394` batches arrive; see [`docs/HOMEPAGE_DISCOVER_PLAN.md`](docs/HOMEPAGE_DISCOVER_PLAN.md) for the full-checklist expansion checklist.
