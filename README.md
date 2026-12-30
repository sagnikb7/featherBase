# FeatherBase

FeatherBase is a field guide to the birds of the Indian subcontinent. Browse the species catalog, compare photos and field marks, and see where to look for each bird. Discover a bird each day and share it as a species card. The Vue 3 app is backed by an Express 5 API and MongoDB.

[Open FeatherBase](https://featherbase.netlify.app)

[![Hosted on Netlify](https://img.shields.io/badge/Hosted%20on-Netlify-16735F?logo=netlify&logoColor=white)](https://featherbase.netlify.app)

## Preview

![FeatherBase on mobile showing Bird of the Day and the Field Index, kingfisher search results, the White-winged Duck species guide, and Settings](docs/screenshots/mobile-preview.png)

Captured for v0.4.0 at 390 × 844 in Light mode with local bird records. View the full-size [Field Index](docs/screenshots/mobile-field-index.png), [search](docs/screenshots/mobile-search.png), [species guide](docs/screenshots/mobile-species.png), or [Settings](docs/screenshots/mobile-settings.png).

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

| Setting | Where | Purpose |
| --- | --- | --- |
| `MONGO_DB` | Root `.env` or hosting environment | MongoDB connection string |
| `PORT` | Root `.env` or hosting environment | Express port, defaults to 8888. Update the proxy target in `web/vite.config.ts` for a different local port |
| `ADMIN_TOKEN` | Root `.env` or hosting environment | Secret used by the bird update API |
| `DEBUG` | Root `.env` or hosting environment | Enables debug logging. Defaults to false |
| `VITE_IMG_DELIVERY_MODE` | Vite environment or `web/.env.local` | Use `online` for the image CDN (default) or `offline` for locally supplied files in `public/images/birds/` |

## Develop and verify

Use `pnpm check` from the root for the same checks used by [CI](.github/workflows/check.yml). The Node suite covers API routing, validation, search, admin updates, the daily pick, and catalog script logic. Vitest covers the daily client, species navigation, sharing, theme contrast, and service worker cache behavior. The suites run without MongoDB or application secrets.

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

- [API contract](docs/API.md) for routes, pagination, search, and admin updates.
- [Design system](DESIGN.md) for themes, layouts, and share cards.
- [Bird data playbook](docs/AI_WORKFLOWS.md) for provenance, importing, and review.
- [Product roadmap](ROADMAP.md) for planned work.

## Deploy

The [Netlify configuration](netlify.toml) publishes `web/dist` and forwards `/v1.0/*` and `/_health` to the Express function. Other paths fall through to the Vue app. The [Render configuration](render.yaml) runs Express and serves the built frontend from the same origin. Set `MONGO_DB` in the host environment and set `ADMIN_TOKEN` if the deployment needs the admin update endpoint.

The badge above identifies the host. To show live deployment status, replace it with the site's generated Markdown from [Netlify's deploy badge settings](https://docs.netlify.com/manage/monitoring/status-badges/).

## App version

The root [package.json](package.json) sets the version shown in **Settings → About**. Each release gets a matching annotated Git tag and a [changelog entry](CHANGELOG.md). The [release workflow for coding agents](AGENTS.md#release-a-version) covers version selection, checks, publishing, and deployment verification. The `/v1.0` API path and the version on individual bird records track their own contracts and data revisions.

## Bird data

The project uses collected species names, generated drafts, and eBird taxonomy checks. A taxonomy match confirms the fields recorded in the verification metadata. Cross-check conservation status, distribution, and sighting details against the sources relevant to those claims. Follow the [bird data playbook](docs/AI_WORKFLOWS.md) before running an import or verification job.
