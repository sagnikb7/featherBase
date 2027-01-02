# FeatherBase

**Know every bird. Even offline.**

FeatherBase is an offline-first field guide to the birds of the Indian subcontinent — browse verified species records, compare photos and field marks, explore habitats, and share collector-style species cards. Built with Vue 3, Express 5, and MongoDB.

[Open FeatherBase](https://featherbase.netlify.app) · [![Hosted on Netlify](https://img.shields.io/badge/Hosted%20on-Netlify-16735F?logo=netlify&logoColor=white)](https://featherbase.netlify.app)

![FeatherBase dark-theme mobile showcase: Field Index, Species guide with plumage swatches, and Settings](docs/screenshots/mobile-preview.png)

Captured in **Dark mode** (`390 × 844` @ 2x) with local bird records. View full-size screens: [Field Index](docs/screenshots/mobile-field-index.png) · [Species guide](docs/screenshots/mobile-species.png) · [Settings](docs/screenshots/mobile-settings.png).

## Highlights

- **650 verified Indian species (`fb-pipeline-v3.0`)** with **2,575 optimized photographs** across **647** photographed species (`#1–650`).
- **Field-ready identification UI** — borderless plumage color swatch dots, grouped diet food icons (20 Phosphor icon groups), 5-step size scale, and plain-English tooltips for **Range size**, **Movement**, and **Presence in India**.
- **Collector share cards** — theme-independent archival PNG cards with rarity-tiered double frames and open editorial stats, ready for WhatsApp or native share.
- **Fast search & discovery** — search by common name, scientific name, catalog serial (`#412`), order, family, or common group, plus a daily **Bird of the Day**.
- **Offline-first PWA** — installable on iOS/Android/desktop with smart API/shell caching, self-hosted fonts, and full offline Docker self-hosting.

## Install FeatherBase

Open FeatherBase in your browser and choose **Install** when offered. On iPhone or iPad, open the Share menu, choose **Add to Home Screen**, and leave **Open as Web App** enabled if shown.

The installed app can open offline and show bird records it has already cached. Open it online to receive new builds. Once an update is ready, FeatherBase applies it when you next return to the installed app. Browser tabs offer a **Reload** button. See the [PWA feature map](docs/FEATURES.md#pwa-caching) for local verification.

## Run locally

Use Node.js 22.13 or newer and pnpm 10.34.5. Install both sets of dependencies from the repository root.

```bash
pnpm install --frozen-lockfile
pnpm --dir web install --frozen-lockfile
```

For development against a MongoDB instance you control, copy `.env.template` to `.env` and set `MONGO_DB`. The development scripts load this file through Node. Keep it out of version control.

```bash
pnpm dev
```

Open [the Vite app](http://localhost:8418). Vite proxies API and local image requests to Express on port 8888. Use `pnpm dev:BE` for the watched API or `pnpm dev:FE` for Vite alone. The development server binds to loopback by default. To override the frontend port for one run, use `pnpm --dir web dev --port <port>`.

| Setting | Where | Options / Default | Impact |
| --- | --- | --- | --- |
| `NODE_ENV` | Root `.env` or hosting environment | `development` (default), `production`, `test`, `local`, `ci` | Selects the Express runtime environment |
| `MODE` | Root `.env` or hosting environment | `server` (default) | Only `server` is supported; runs Express and serves `web/dist` + `public/` when `NETLIFY` is unset |
| `SERVICE_NAME` | Root `.env` or hosting environment | `feather-base` or empty (default) | Service label validated by `src/config.js` |
| `PORT` | Root `.env` or hosting environment | Number, default `8888` | Express port. Update the proxy target in `web/vite.config.ts` if you change it for local dev |
| `DEBUG` | Root `.env` or hosting environment | `false` (default) / `true` | Enables verbose debug logging |
| `DISABLE_HTTPS_UPGRADE` | Root `.env` or Docker environment | `false` (default) / `true` | Disables CSP `upgrade-insecure-requests` so local/offline HTTP serving works across devices and browsers |
| `ENABLE_PIPELINE_DOC` | Root `.env` or Docker environment | `false` (default) / `true` | Serves `docs/pipeline-explainer.html` at `/pipeline` in local Docker for loopback `Host` requests (never on Netlify) |
| `BIRD_IMAGES_DIR` | Root `.env` or shell env (Docker) | Default `../birdImages/assets/images/optimised_birds` | Host directory bind-mounted read-only to `/app/public/images/birds` in `docker-compose.yml` |
| `MONGO_DB` | Root `.env` or hosting environment | Connection string (empty default) | Primary MongoDB connection string used by the API and DB scripts |
| `LOCAL_MONGO_DB` | Root `.env` | Default `mongodb://localhost:27017/featherBase` | Target local MongoDB URI mirrored by `pnpm db:sync-local` |
| `VITE_IMG_DELIVERY_MODE` | `web/.env.local`, shell env, or build arg (not root `.env`) | `online` (default) / `offline` | **Baked into `web/dist` at Vite build time** (changing it after building has no effect). `online` (or any value other than `offline`) loads `image.cdn` from GitHub Pages. `offline` resolves images to `/images/birds/<file>`, served by Express from gitignored `public/images/birds/` (and proxied by Vite on port `8418` in dev). Also toggles `ONLINE_MODE` on `/test-cards` |
| `VITE_ENABLE_HD_VOICE` | `web/.env.local`, shell env, or build arg (not root `.env`) | `false` (default) / `true` | **Baked into `web/dist` at Vite build time.** Enables the experimental on-device Kokoro-82M HD Voice UI, prompt, prewarming, and playback. **Off by default** while code is kept intact — real-world mobile synthesis latency is currently too slow for users; set to `true` only to re-test or evaluate future alternatives |

> **Note:** In `offline` mode, make sure `public/images/birds/` contains the latest optimized JPEGs from `birdImages/assets/images/optimised_birds/` (or bind-mount them in Docker) — `public/images/birds/` is gitignored and not refreshed automatically.

## Self-host (offline Docker)

FeatherBase can run **100% offline** in Docker Compose with local MongoDB, self-hosted fonts (`DM Mono`, `Manrope`, `Newsreader`), and bird photos served straight from `birdImages`.

### Prerequisites

- Docker / OrbStack with Compose v2
- `data/local-dump/latest/{birds,meta}.json` (run `pnpm db:sync-local` to refresh from Atlas)
- Sibling repo `../birdImages/assets/images/optimised_birds/` (`2,575` optimized JPEGs) — or override via `BIRD_IMAGES_DIR`

### Start, stop, and re-seed

```bash
pnpm docker:up        # build web/dist (offline mode + local fonts) and start mongo + app on :8888
pnpm docker:down      # stop containers (keeps mongo_data volume)
pnpm docker:reset-db  # wipe volume and re-seed from data/local-dump/latest/
```

This builds `web/dist` (offline mode + local fonts), starts `mongo:7` seeded automatically on first boot via `docker/mongo-init/01-seed.js`, serves bird photos from `BIRD_IMAGES_DIR`, and exposes the pipeline dashboard at [http://localhost:8888/pipeline](http://localhost:8888/pipeline) (`ENABLE_PIPELINE_DOC=true`).

### Image delivery options

- **Default — read-only bind mount** (`docker-compose.yml`): mounts `${BIRD_IMAGES_DIR:-../birdImages/assets/images/optimised_birds}` to `/app/public/images/birds:ro`. Keeps the image small (~200 MB) and picks up newly scraped images without rebuilding.
- **Portable self-contained image**: bakes the JPEGs directly into a Docker layer via BuildKit named context (useful for `docker save` / `docker load` onto an air-gapped machine):
  ```bash
  docker build --target portable --build-context birdimages=../birdImages -t featherbase:offline .
  ```

### Local Docker vs. Netlify benchmark

Steady-state measurements (5 runs each after 1 warm-up request, measured on macOS with OrbStack, `mongo:7`, and `cache: 'no-store'` — after adding MongoDB indexes, parallelized detail fetches, in-memory catalog search, and `Cache-Control` headers):

| Endpoint / Asset | Size | Local Docker (avg) | Live Netlify + GitHub Pages CDN (avg) | Speedup |
| --- | ---: | ---: | ---: | ---: |
| `/_health` | 15 B | **1.9 ms** *(1.6–2.4 ms)* | 384.6 ms *(359–425 ms)* | **~202×** |
| `/v1.0/birds` (list) | 1,462 B | **6.8 ms** *(4.1–11.7 ms)* | 576.6 ms *(565–588 ms)* | **~85×** |
| `/v1.0/birds?search=eagle` (search) | 1,508 B | **13.3 ms** *(5.7–26.3 ms)* | 592.7 ms *(577–628 ms)* | **~45×** |
| `/v1.0/birds/1` (detail + meta) | 3,557 B | **8.6 ms** *(5.8–15.2 ms)* | 2,072.9 ms *(119–7,246 ms)* | **~241×** |
| `/v1.0/birds/groups` | 2,160 B | **9.6 ms** *(4.7–17.1 ms)* | 108.3 ms *(94–129 ms)* | **~11×** |
| Bird photo JPEG (`#1`) | 22,387 B | **5.4 ms** *(3.0–8.7 ms)* | 96.5 ms *(82–128 ms)* | **~18×** |
| Bird list WebP thumb (`#1`) | **846 B** *(1.22 MB / 647)* | **4.5 ms** *(3.3–6.9 ms)* | 80.4 ms *(77.4–83.8 ms)* | **~26.5× smaller** *(7d cache)* |
| Bird list WebP thumb (`#197`) | **1,306 B** | **3.1 ms** *(2.5–3.6 ms)* | 79.9 ms *(75.6–84.3 ms)* | — |

*Note: On Netlify, the `/v1.0/birds/1` spike (`7,246 ms` max) reflects a serverless cold start / redeploy right after push; warm hits returned in `~119 ms`. Local Docker serves straight from Express + local MongoDB with zero cold-start penalty.*

### API performance & search

- **MongoDB indexes:** unique sparse `serialNumber` indexes on `birds` and `meta`, plus case-insensitive collation indexes (`locale: 'en', strength: 2`) on `family`, `commonGroup`, and `order`.
- **Parallelized detail API:** `GET /v1.0/birds/:id` fetches the bird document, projected `meta`, and `previous`/`next` neighbor serials concurrently in one round trip instead of three sequential queries.
- **In-memory catalog search & ranking:** `GET /v1.0/birds` and `GET /v1.0/birds/groups` share a cached catalog snapshot (1-hour TTL, ~200 KB for the full India checklist). Text queries rank matches across 5 tiers — **exact name → name prefix → word-boundary name → scientific name → group/family/order prefix** — breaking ties by `serialNumber`. Browsing without `search` stays in `serialNumber` order.
- **HTTP caching:** catalog endpoints (`list`, `groups`, `detail`) return `Cache-Control: public, max-age=300, stale-while-revalidate=3600`; `GET /v1.0/birds/daily` stays `no-cache` and is cached server-side per UTC day.

See [docs/API.md](docs/API.md) for the full route, search, and caching contract.

## Develop and verify

Use `pnpm check` from the root for the same checks used by [CI](.github/workflows/check.yml). The Node suite covers API routing, validation, search, the daily pick, and catalog script logic. Vitest covers the daily client, species navigation, sharing, theme contrast, and service worker cache behavior. The suites run without MongoDB or application secrets.

| Command | Scope |
| --- | --- |
| `pnpm check` | Run lint, type checking, both test suites, and the frontend build |
| `pnpm test` | Run backend and frontend suites |
| `pnpm test:backend` | Run the Node test suite |
| `pnpm test:frontend` | Run the Vitest suite |
| `pnpm lint` | Run the repository lint checks |
| `pnpm typecheck` | Check Vue and TypeScript types |
| `pnpm coverage:backend` | Report backend test coverage |
| `pnpm build:frontend` | Build the Vue app using installed dependencies |
| `pnpm thumbs:generate` | Generate `144px` WebP list thumbnails (`web/public/images/thumbs/<serial>.webp`, requires `cwebp`) from `../birdImages`; supports `--serials`, `--force`, and `--dry-run`. `BirdListRow.vue` serves these first and falls back to the full-size CDN image if missing |

Use `pnpm quality` for the full advisory Fallow scan. `pnpm quality:diff --base HEAD` reviews uncommitted changes. For a change that is already committed, pass its starting Git ref instead. Verify flags involving Vue auto-imports, virtual modules, or Mongoose repository methods against the source before removing code.

`pnpm quality:gate` fails on import cycles and on duplicate code groups outside the checked-in baseline. The baseline records existing duplicates and stays visible in the full report. Keep it from growing during routine changes.

The commit hook runs backend lint. For a clean checked-out branch, the push hook runs the quality gate and prints failures in the terminal. GitHub Actions checks the committed code on pushes and pull requests, reports file and line details in the workflow log, and stores the full JSON as the `featherbase-quality` artifact.

Start with the [feature map](docs/FEATURES.md) to find the relevant code and tests. Coding agents use [AGENTS.md](AGENTS.md) for the same entry points and workflow.

## How it fits together

| Where | What lives there |
| --- | --- |
| [`src/`](src/) | Express routes, validation, services, MongoDB repositories, and data scripts |
| [`web/`](web/) | Vue pages, shared components, CSS, and the service worker |
| [`data/`](data/) and [`DataCollector/`](DataCollector/) | Species batches, collection scripts, prompts, and the eBird taxonomy reference |
| [`netlify/`](netlify/) | Serverless entry point for Express |

- [API contract](docs/API.md) for routes, pagination, and search.
- [Design system](DESIGN.md) for themes, layouts, and share cards.
- [Bird data playbook](docs/AI_WORKFLOWS.md) for provenance, importing, and review.
- [Product roadmap](ROADMAP.md) for planned work.

## Deploy

The [Netlify configuration](netlify.toml) publishes `web/dist` and forwards `/v1.0/*` and `/_health` to the Express function. Other paths fall through to the Vue app. The [Render configuration](render.yaml) runs Express and serves the built frontend from the same origin. Set `MONGO_DB` in the host environment.

The badge above identifies the host. To show live deployment status, replace it with the site's generated Markdown from [Netlify's deploy badge settings](https://docs.netlify.com/manage/monitoring/status-badges/).

## App version

The root [package.json](package.json) sets the version shown in **Settings → About**. Each release gets a matching annotated Git tag and a [changelog entry](CHANGELOG.md). The [release workflow for coding agents](AGENTS.md#release-a-version) covers version selection, checks, publishing, and deployment verification. The `/v1.0` API path and the version on individual bird records track their own contracts and data revisions.

## Bird data

The project uses collected species names, generated drafts, and eBird taxonomy checks. A taxonomy match confirms the fields recorded in the verification metadata. Cross-check conservation status, distribution, and sighting details against the sources relevant to those claims. Follow the [bird data playbook](docs/AI_WORKFLOWS.md) before running an import or verification job.

> **650-species snapshot note (plumage swatches, diet icons & `/pipeline` insights):**
> - **Plumage color swatches** ([web/src/utils/plumageColors.ts](web/src/utils/plumageColors.ts)) map the **29** normalized colors found across the first **650** ingested species (`#1–650`) to natural hex swatches shown as hover/focus dots in Bird Details. Any unmapped colors introduced later fall back to a neutral dot (`#9aa1a8`). Recompute the map once all ~1,394 species are ingested.
> - **Diet food icons** ([web/src/utils/dietIcons.ts](web/src/utils/dietIcons.ts)) map all **387** unique normalized diet items (from **3,111** entries across `#1–650`) into **20** Phosphor icon groups (e.g. `bones` + `bone marrow` share `i-ph-bone`; `fish` + `small fish` share `i-ph-fish`). Unmapped future items fall back to `i-ph-fork-knife` (`isKnown: false`). **For `#651–1394`, do not rework the 387 mapped terms** — diff only newly introduced unique diet strings from `data/local-dump/latest/birds.json` against `DIET_ICON_GROUPS` and append them to existing groups (or add a new group if genuinely distinct).
> - **Localhost `/pipeline` explorer & taxonomy tree** ([docs/pipeline-explainer.html](docs/pipeline-explainer.html), backed by loopback-only `/pipeline/api/*` endpoints in [src/middlewares/localPipelineDoc.js](src/middlewares/localPipelineDoc.js)) reads `DataCollector/wiki_archive/*.md` and `data/local-dump/latest/birds.json` (currently **650** species: 28 orders, 64 families, 65 common groups). Run `pnpm db:sync-local` to refresh the dump and recompute these insights automatically as new batches arrive.
