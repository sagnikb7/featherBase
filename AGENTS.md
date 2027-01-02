# Working on FeatherBase

FeatherBase is an offline-first Indian subcontinent bird field guide: Vue 3 + UnoCSS + Vite PWA in [`web/`](web/) and Express 5 + Mongoose + `NodeCache` in [`src/`](src/).

## Quick Orientation (Read First)

| Need to understand or change… | Canonical doc | Primary code entry points |
| --- | --- | --- |
| User journeys, components & tests | [`docs/FEATURES.md`](docs/FEATURES.md) | [`web/src/pages/index.vue`](web/src/pages/index.vue), [`web/src/pages/bird/[id].vue`](web/src/pages/bird/%5Bid%5D.vue) |
| HTTP routes, query params & caching | [`docs/API.md`](docs/API.md), [`src/AGENTS.md`](src/AGENTS.md) | [`src/routes/birdRouter.js`](src/routes/birdRouter.js), [`src/validators/birdValidator.js`](src/validators/birdValidator.js), [`src/services/birdService.js`](src/services/birdService.js) |
| Daily Discover home & `#651–1394` roadmap | [`docs/HOMEPAGE_DISCOVER_PLAN.md`](docs/HOMEPAGE_DISCOVER_PLAN.md) | [`src/services/discoverFacets.js`](src/services/discoverFacets.js), [`src/services/taxonomyGlossary.js`](src/services/taxonomyGlossary.js), [`web/src/components/DiscoverHome.vue`](web/src/components/DiscoverHome.vue) |
| Visual tokens, themes, WCAG contrast & UI rules | [`docs/DESIGN.md`](docs/DESIGN.md), [`web/AGENTS.md`](web/AGENTS.md) | [`web/src/styles/tokens.css`](web/src/styles/tokens.css), [`web/src/components/FieldTooltip.vue`](web/src/components/FieldTooltip.vue), [`web/tests/themeContrast.test.ts`](web/tests/themeContrast.test.ts) |
| Bird data pipeline, imports & Atlas sync | [`docs/AI_WORKFLOWS.md`](docs/AI_WORKFLOWS.md), [`docs/DATA_PIPELINE_WORKFLOW.md`](docs/DATA_PIPELINE_WORKFLOW.md) | [`src/scripts/`](src/scripts/), [`src/utils/localDumpSync.js`](src/utils/localDumpSync.js), [`data/taxonomy_glossary.json`](data/taxonomy_glossary.json) |
| Product direction & setup / Docker | [`docs/ROADMAP.md`](docs/ROADMAP.md), [`README.md`](README.md) | [`Dockerfile`](Dockerfile), [`docker-compose.yml`](docker-compose.yml), [`netlify.toml`](netlify.toml) |

Use `rg -n '<route, symbol, or UI label>' src web/src docs` to trace any symbol end-to-end.

## Make a Change

1. Check `git status --short` and read the relevant source and tests before editing. Keep existing user work in place.
2. Follow the existing layered architecture:
   - **Backend (`src/`)**: `birdRouter.js` (literal routes before `/:id`) → `birdValidator.js` (Joi `req.validated`) → `birdController.js` → `birdService.js` / `discoverFacets.js` / `taxonomyGlossary.js` → `birdBasicModel.js` / `metaModel.js`.
   - **Frontend (`web/`)**: update [`web/src/types/common.ts`](web/src/types/common.ts), composables, components, [`web/pwa/sw.js`](web/pwa/sw.js) (when adding endpoints), and [`docs/API.md`](docs/API.md) together when contracts change.
3. Reuse shared components (`BirdListRow.vue`, `FieldTooltip.vue`, `SerialBadge.vue`, `BirdImage.vue`, `InstallAppModal.vue`), CSS custom properties (`tokens.css`), and backend predicates (`matchesFacetFilters` so `/discover` counts and `/v1.0/birds` totals never drift). Across mobile (`<=640px`), tablet (`641–1023px`), and desktop (`>=1024px`, including `740–780px` laptop browser heights), ensure opening viewports (`100svh` minus chrome/tab bars) close cleanly at the end of a complete section without bisecting cards or requiring scroll on `/settings` (verified via `pnpm test:e2e`). Remove dead code introduced by your change and keep unrelated cleanup separate.
4. Cover observable behavior and failure paths with deterministic unit tests (`node --test` in `src/tests/` and `vitest` in `web/tests/`). Keep tests independent of live MongoDB, network access, and credentials using fixed UTC clocks and fixtures.
5. Before committing or handing off, run:
   ```bash
   pnpm check
   pnpm quality:gate
   pnpm quality:diff --base <ref>
   ```
   Resolve confirmed regressions and rerun. Explain any remaining advisory findings or false positives in your handoff, and never grow `fallow-baselines/duplication.json` to mask new duplication.
6. Update `docs/FEATURES.md` when ownership, entry points, or verification tests move.

## Release a Version

When the user asks to release, push a release, or deploy:

1. Use root [`package.json`](package.json) as the single source of truth for app version (patch = fixes/maintenance, minor = backward-compatible features, major = breaking change or `1.0`). Keep `/v1.0` API route versions and bird record `version`/`pipelineVersion` independent.
2. Bump `package.json` once per release, record it in [`CHANGELOG.md`](CHANGELOG.md), run `pnpm check` + `pnpm quality:gate`, and confirm built **Settings → About** shows the new version.
3. Create an annotated `v<version>` Git tag on the verified release commit. Push commit and tag **only with explicit user authorization**. Never move or reuse a published tag.
4. After pushing, report the Git result. Check Netlify deployment status, served assets, or `/_health` only when explicitly requested by the user.

## Operational Boundaries

- Document new environment variables in [`.env.template`](.env.template). **Never read, print, log, or commit `.env` or live database connection strings.**
- Use fixtures for routine coding and testing. Connect to live MongoDB or run write/sync jobs (`pnpm db:sync-local`, `pnpm db:dump`, `verify-birds`, batch upserts) only when explicitly requested.
- In Docker (`docker-compose.yml`), `AUTO_SYNC_LOCAL_DUMP=true` automatically reconciles the `mongo` container from `data/local-dump/latest/manifest.json` on startup whenever a newer local dump exists.
- Let Vite plugins regenerate `web/auto-imports.d.ts`, `web/components.d.ts`, and `web/typed-router.d.ts`.
- **Code-only repo rule:** `featherBase` exclusively hosts code and never stores bird photos or list thumbnails. Both compressed JPEGs (`../birdImages/assets/images/optimised_birds/`) and `144px` WebP thumbnails (`../birdImages/assets/images/thumbs/<serialNumber>.webp`, generated via `pnpm thumbs:generate` using `cwebp`) live in the sibling `birdImages` repo. Image/data sources are configured solely via `web/src/config/imageSources.json` and `VITE_IMAGE_SOURCE` (`local` | `github` | `avicommons`).
- Always get explicit user approval before running `git push`.
