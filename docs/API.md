# Bird API Contract

The FeatherBase frontend does not use this API. It reads `data/catalog.json` and `data/birds.json` from the images repository and runs the same [`catalog.js`](../src/services/catalog.js) in the browser.

Mounted by [`src/routes/index.js`](../src/routes/index.js) under `/v1.0/birds` ([`birdRouter.js`](../src/routes/birdRouter.js)). Request validation lives in [`birdValidator.js`](../src/validators/birdValidator.js), HTTP translation in [`birdController.js`](../src/controllers/birdController.js), and in-memory catalog indexing/filtering in [`birdService.js`](../src/services/birdService.js), [`discoverFacets.js`](../src/services/discoverFacets.js), and [`taxonomyGlossary.js`](../src/services/taxonomyGlossary.js).

## Routes

| Method | Path | Response shape | Notes |
| --- | --- | --- | --- |
| `GET` | `/_health` | `{ status: "ok" }` | Health check for Docker and uptime probes |
| `GET` | `/v1.0/birds` | `{ success, data, lens?, pagination }` | Paginated compact bird rows (`serialNumber` ascending unless ranked by `search`) |
| `GET` | `/v1.0/birds/groups` | `{ success, totalSpecies, data }` | `{ title, count }[]` sorted by `count` desc, plus live `totalSpecies` count |
| `GET` | `/v1.0/birds/daily` | `{ success, day, data }` | Deterministic UTC-day (`YYYY-MM-DD`) full bird pick (`404` with `data: null` if empty) |
| `GET` | `/v1.0/birds/discover` | `{ success, day, data }` | Deterministic UTC-day Discover home modules (`palette`, `insight`, `familySpotlight`, `singularLineages`, `totalSpecies`; `404` if empty) |
| `GET` | `/v1.0/birds/:id` | `{ success, data, neighbors, taxonomyCounts, taxonomyMeta }` | Full bird record by positive integer `serialNumber`, with `meta.images`, `neighbors`, live `taxonomyCounts`, and `taxonomyMeta` (`order` & `family` glossary entries). Absent serials return `200` with `{ success: false, data: {} }` |
| `GET` | `/v1.0/birds/image-proxy?url=…` | Raster bytes (`<= 8 MiB`) | Proxies allowlisted HTTPS catalog images for Canvas share-card export |

Literal routes (`/groups`, `/daily`, `/discover`, `/image-proxy`) MUST always be declared before `/:id` in `birdRouter.js`. Invalid query or path parameters return `400`. The public HTTP API is strictly read-only.

Responses are same-origin only unless `CORS_ORIGIN` is set, which adds `Access-Control-Allow-Origin` and a `cross-origin` resource policy.

## List, Search & Discovery Facet Filters (`GET /v1.0/birds`)

- **Pagination**: `page` (`>= 1`, default `1`), `size` (`1–100`, default `10`). Response `pagination` contains `{ page, size, total, totalPages, hasNext, hasPrevious }`.
- **Search (`search`)**: Trimmed, max `100` chars. Pure digits (`0001`, `42`) match exact `serialNumber`. Text queries require `>= 3` characters, treat hyphens and spaces interchangeably, equate `grey`/`gray`, and rank matches across 5 tiers:
  1. Exact common name
  2. Common name prefix
  3. Word-boundary match in common name
  4. Word-boundary match in scientific name
  5. Prefix match in `commonGroup`, `family`, or `order` (ties break by `serialNumber` asc)
- **Taxonomy Filters** (case-insensitive exact match): `group`, `family`, `order`.
- **Discovery Facet Filters** (allowlisted slugs shared with `GET /v1.0/birds/discover` for 1:1 count parity):
  - `palette`: `sapphire` | `emerald` | `rufous` | `amber` | `crimson` | `snowy` | `obsidian` (matches primary plumage `colors[0]`)
  - `dietGuild`: `invertebrates` | `aquatic` | `granivore` | `shellfish` | `carnivore` | `frugivore` | `scavenger` | `nectar`
  - `movement`: `resident` | `regional` | `winter` | `vagrant-pelagic` | `summer-passage`
  - `iucn`: `cr` | `en` | `vu` | `nt` | `lc` | `threatened`
  - `bodySize`: `tiny` | `small` | `medium` | `large` | `very-large` *(named `bodySize` so it never collides with pagination `size`)*
  - `hotspot`: `keoladeo` | `kaziranga` | `chilika` | `corbett` | `arunachal` | `kutch` | `western-ghats` | `sundarbans`
  - `rarity`: `1` | `2` | `3` | `4` | `5`
  - `habitatRealm`: `wetlands` | `forests` | `coasts` | `grasslands-arid` | `human-landscapes`
- **Active Lens Metadata (`lens`)**: When a taxonomy or discovery facet filter is active, the response includes `lens: { key, value, eyebrow, title, description }` (including sanitized family/order natural-history descriptions when `family` or `order` is filtered).

## Caching

- `GET /v1.0/birds`, `GET /v1.0/birds/groups`, and found `GET /v1.0/birds/:id` responses send `Cache-Control: public, max-age=300, stale-while-revalidate=3600` backed by an hourly in-memory `catalogIndex` (`NodeCache`).
- `GET /v1.0/birds/daily` and `GET /v1.0/birds/discover` send `Cache-Control: no-cache` and cache the computed payload server-side per UTC day (`daily:YYYY-MM-DD`, `discover:YYYY-MM-DD`).
- `GET /v1.0/birds/image-proxy` sends `Cache-Control: public, max-age=86400`.
