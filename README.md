# FeatherBase

FeatherBase is a Pokédex-style field guide to Indian birds. Browse by species or taxonomy, explore photos and field marks, discover a daily bird, and share species cards. The Vue 3 app is backed by an Express 5 API and MongoDB.

[Open FeatherBase](https://featherbase.netlify.app)

## Run locally

Use Node.js 22 or newer and pnpm 10.6.1. Install both sets of dependencies from the repository root.

```bash
pnpm install --frozen-lockfile
pnpm --dir web install --frozen-lockfile
```

For development against a MongoDB instance you control, copy `.env.template` to `.env` and set `MONGO_DB`. The development scripts load this file through Node. Keep it out of version control.

```bash
pnpm dev
```

Open [the Vite app](http://localhost:8000). Vite proxies API and local image requests to Express on port 8888. Use `pnpm dev:BE` for the watched API or `pnpm dev:FE` for Vite alone.

| Setting | Where | Purpose |
| --- | --- | --- |
| `MONGO_DB` | Root `.env` or hosting environment | MongoDB connection string |
| `PORT` | Root `.env` or hosting environment | Express port, defaults to 8888. Update the proxy target in `web/vite.config.ts` for a different local port |
| `ADMIN_TOKEN` | Root `.env` or hosting environment | Secret used by the bird update API |
| `DEBUG` | Root `.env` or hosting environment | Enables debug logs and detailed error responses. Defaults to false |
| `VITE_IMG_DELIVERY_MODE` | Vite environment or `web/.env.local` | Use `online` for the image CDN (default) or `offline` for locally supplied files in `public/images/birds/` |

## Develop and verify

Use `pnpm check` from the root for the same checks used by [CI](.github/workflows/check.yml). The Node suite covers API routing, request validation, search, filtering, and the daily pick. Vitest covers the daily client and cache-date behavior. The suites run without MongoDB or application secrets.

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

Use `pnpm quality` to inspect Fallow findings for dead code, duplication, and complexity. Use `pnpm quality:diff --base HEAD` for a review of working tree changes, or substitute another Git ref. The review includes existing findings in touched files. CI reports Fallow counts separately from required lint, types, tests, and build checks. Verify flags involving Vue auto-imports, virtual modules, or Mongoose repository methods against the source before removing code.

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

## Bird data

The project uses collected species names, generated drafts, and eBird taxonomy checks. A taxonomy match confirms the fields recorded in the verification metadata. Cross-check conservation status, distribution, and sighting details against the sources relevant to those claims. Follow the [bird data playbook](docs/AI_WORKFLOWS.md) before running an import or verification job.
