# Bird API

The API is mounted by [`src/routes/index.js`](../src/routes/index.js). Bird routes are declared in [`birdRouter.js`](../src/routes/birdRouter.js); the [Joi schemas](../src/validators/birdValidator.js), [controllers](../src/controllers/birdController.js), and [service](../src/services/birdService.js) define request and response behavior.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/_health` | `{ status: "ok" }` when the request reaches the app |
| GET | `/v1.0/birds` | `{ success, data, pagination }` with summary rows in serial order |
| GET | `/v1.0/birds/groups` | `{ success, data }` with `{ title, count }` entries ordered by count descending |
| GET | `/v1.0/birds/daily` | `{ success, day, data }` with an ISO UTC date and the full bird. Returns 404 with `data: null` when there is no pick |
| GET | `/v1.0/birds/:id` | `{ success, data, neighbors }` with the full bird and `data.meta.images`. A valid serial that is absent returns `success: false` and `data: {}` |
| GET | `/v1.0/birds/image-proxy?url=…` | Raster image bytes from the configured HTTPS image directory, for card generation. Response limit: 8 MiB |
| PATCH | `/v1.0/birds/:id` | Authenticated [admin update](#admin-update) |

Use the public positive integer `serialNumber` for `:id`. Invalid query or path parameters return 400. List rows contain `id` (the serial), `serialNumber`, `name`, `scientificName`, and `commonGroup`. Detail image entries contain `file`, `cdn`, and `tags`, with null file and CDN values when no image filename exists. The [Vue types](../web/src/types/common.ts) describe the consumed detail shape.

`neighbors.previous` and `neighbors.next` contain the closest existing serials on either side, skipping gaps. A missing neighbor at either end of the catalog is `null`.

## List and search

- `page` is one-based and defaults to 1. `size` defaults to 10 and accepts 1–100. Pagination includes `page`, `size`, `total`, `totalPages`, `hasNext`, and `hasPrevious`.
- `search` is trimmed and accepts up to 100 characters. Digits alone perform an exact serial match. Text requires at least three characters.
- Text matches case-insensitive word prefixes in the common or scientific name, treating hyphens and spaces interchangeably and matching `grey`/`gray` variants. For example, `owl` finds `Barn Owl` and `Owlet`, and `Lesser Whistling-Duck` matches `Lesser Whistling Duck`. It also matches the start of known order, family, or group names. Matching taxonomy values join the name alternatives in the same query.
- `group`, `family`, and `order` are additional case-insensitive exact filters. They narrow the search results. The service caches taxonomy lookups for one hour.

## Admin update

Send a partial bird object and either an `Authorization: Bearer <token>` or `X-Admin-Token` header. The API returns 503 when no admin token is configured, 401 for missing or invalid credentials, and 404 if the bird is absent or no patchable fields were supplied. The service allowlist is `PATCHABLE_FIELDS`. An object under `verification` updates individual keys so sibling verification entries are preserved.
