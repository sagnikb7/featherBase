# Bird API

The API is mounted by [`src/routes/index.js`](../src/routes/index.js). Bird routes are declared in [`birdRouter.js`](../src/routes/birdRouter.js); the [Joi schemas](../src/validators/birdValidator.js), [controllers](../src/controllers/birdController.js), and [service](../src/services/birdService.js) define request and response behavior.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/_health` | `{ status: "ok" }` when the request reaches the app |
| GET | `/v1.0/birds` | `{ success, data, pagination }` with summary rows in serial order |
| GET | `/v1.0/birds/groups` | `{ success, data }` with `{ title, count }` entries ordered by count descending |
| GET | `/v1.0/birds/daily` | `{ success, day, data }` with an ISO UTC date and the full bird. Returns 404 with `data: null` when there is no pick |
| GET | `/v1.0/birds/:id` | `{ success, data, neighbors, taxonomyCounts }` with the full bird, `data.meta.images`, and species counts for `order`, `family`, and `group`. A valid serial that is absent returns `success: false` and `data: {}` |
| GET | `/v1.0/birds/image-proxy?url=…` | Raster image bytes from the configured HTTPS image directory, for card generation. Response limit: 8 MiB |

Use the public positive integer `serialNumber` for `:id`. Invalid query or path parameters return 400. List rows contain `id` (the serial), `serialNumber`, `name`, `scientificName`, `commonGroup`, and `thumbnail` (`{ file, cdn }` for the first photo, or `null` when unavailable). Detail image entries contain `file`, `cdn`, and `tags`, with null file and CDN values when no image filename exists. The [Vue types](../web/src/types/common.ts) describe the consumed detail shape.

`neighbors.previous` and `neighbors.next` contain the closest existing serials on either side, skipping gaps. A missing neighbor at either end of the catalog is `null`.

## List and search

- `page` is one-based and defaults to 1. `size` defaults to 10 and accepts 1–100. Pagination includes `page`, `size`, `total`, `totalPages`, `hasNext`, and `hasPrevious`.
- `search` is trimmed and accepts up to 100 characters. Digits alone perform an exact serial match. Text requires at least three characters.
- Text matches case-insensitive word prefixes in the common or scientific name, treating hyphens and spaces interchangeably and matching `grey`/`gray` variants. For example, `owl` finds `Barn Owl` and `Owlet`, and `Lesser Whistling-Duck` matches `Lesser Whistling Duck`. It also matches the start of known order, family, or group names.
- Text search results are ranked by relevance: **1.** exact common name, **2.** common name prefix, **3.** word-boundary match in common name, **4.** word-boundary match in scientific name, **5.** prefix match in group/family/order. Ties break by `serialNumber` ascending. Browse requests without `search` remain sorted by `serialNumber` ascending.
- `group`, `family`, and `order` are additional case-insensitive exact filters that narrow the results.
- List, search, and group counts are served from a single projected in-memory catalog snapshot cached for one hour (`NodeCache`).

## Caching

- `GET /v1.0/birds`, `GET /v1.0/birds/groups`, and found responses from `GET /v1.0/birds/:id` send `Cache-Control: public, max-age=300, stale-while-revalidate=3600`.
- `GET /v1.0/birds/daily` sends `Cache-Control: no-cache` and caches the selected species server-side per UTC day.
- `GET /v1.0/birds/image-proxy` sends `Cache-Control: public, max-age=86400`.
