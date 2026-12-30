# Feature map

Search by feature name, route, or code symbol. Start with the entry point, trace its dependencies, then open the nearest test. The [API contract](API.md), [design system](../DESIGN.md), and [bird data playbook](AI_WORKFLOWS.md) cover requirements that cut across features.

| Feature | Entry points | Behavior and checks |
| --- | --- | --- |
| Field Index, search, filters, pagination | [Home](../web/src/pages/index.vue), [shared bird row](../web/src/components/BirdListRow.vue), [bird routes](../src/routes/birdRouter.js), [validator](../src/validators/birdValidator.js), [service](../src/services/birdService.js) | `getAllBirds` and `buildSearchFilterFromLists`. See [search tests](../src/tests/birdService.search.test.js), [filter tests](../src/tests/birdService.filter.test.js), [validator tests](../src/tests/birdValidator.test.js), and [HTTP checks](../src/tests/dailyBird.test.js). Search waits 300 ms in the browser and uses the API for results. |
| Bird of the Day, daily sharing | [Controller](../src/controllers/birdController.js), [service](../src/services/birdService.js), [client helper](../web/src/composables/botd.ts), [Home](../web/src/pages/index.vue), [Settings](../web/src/pages/settings.vue) | `GET /v1.0/birds/daily` and `fetchDailyBird`. The backend selects from existing serials by UTC date. The client rejects an older day from offline cache and stores the accepted serial in session storage for the detail badge. See [API tests](../src/tests/dailyBird.test.js) and [client tests](../web/tests/botd.test.ts). |
| Species detail, gallery, image delivery | [Species page](../web/src/pages/bird/%5Bid%5D.vue), [BirdImage](../web/src/components/BirdImage.vue), [detail CSS](../web/src/styles/components/bird-detail.css), [service](../src/services/birdService.js), [CDN constants](../src/constants/common.js) | `GET /v1.0/birds/:id` uses the public serial. It joins image metadata only on detail requests. The gallery supports swipe, dots, and arrows. Keep empty images and older records usable. Check wide and narrow layouts when these files change. |
| Taxonomy, colors, conservation, rarity | [Bird model](../src/models/birdBasicModel.js), [group colors](../web/src/composables/groupColor.ts), [IUCN chips](../web/src/composables/iucn.ts), [rarity](../web/src/composables/rarity.ts), [bird types](../web/src/types/common.ts) | Preserve the same group color across routes and keep verified fields distinct from generated descriptions. |
| Trading cards, Midnight unlock | [Card renderer](../web/src/composables/shareCard.ts), [Settings](../web/src/pages/settings.vue), [theme store](../web/src/composables/settings.ts) | The Canvas renderer produces a 630×880 card at 2×. It uses native file sharing where supported and downloads a PNG otherwise. Settings confirms a successful share before unlocking Midnight. Use [design section 10](../DESIGN.md#10-share-card-system) when changing a card. |
| Navigation, styles, responsive layout | [App shell](../web/src/App.vue), [BottomNav](../web/src/components/BottomNav.vue), [tokens](../web/src/styles/tokens.css), [CSS entry point](../web/src/styles/main.css) | Keep the mobile layouts, touch targets, safe areas, and reduced motion support in [DESIGN.md](../DESIGN.md). |
| PWA, offline, install, local cache | [Service worker](../web/public/sw.js), [manifest](../web/public/manifest.json), [network status](../web/src/composables/networkStatus.ts), [install prompt](../web/src/composables/pwaInstall.ts), [Settings](../web/src/pages/settings.vue) | Review both online and cached behavior in [PWA caching](#pwa-caching). |
| Admin bird edits | [Bird routes](../src/routes/birdRouter.js), [admin auth](../src/middlewares/adminAuth.js), [service](../src/services/birdService.js) | `PATCH /v1.0/birds/:id` requires a token, uses a field allowlist, and merges individual verification keys. See the [API contract](API.md#admin-update) and [HTTP checks](../src/tests/dailyBird.test.js). |
| Data import and verification | [Scripts](../src/scripts/), [source batches](../data/birds/), [taxonomy reference](../DataCollector/ebird.csv), [bird model](../src/models/birdBasicModel.js) | Import, enrich, migrate, and verify are database operations. Use the [bird data playbook](AI_WORKFLOWS.md). |
| Development and hosting | [Express app](../src/app.js), [standalone entry](../index.js), [Vite config](../web/vite.config.ts), [Netlify function](../netlify/functions/api.mjs), [Render config](../render.yaml) | The standalone server and Netlify function share the Express app. Vite proxies development API calls. |

## Search examples

```bash
rg -n 'fetchDailyBird|getDailyBird|/daily' src web/src web/tests
rg -n 'buildSearchFilterFromLists|commonGroup' src/services src/tests
rg -n 'cacheFirst|networkFirst|CACHE_NAME' web/public/sw.js
```

## PWA caching

The worker serves static assets from cache when available. Groups, numeric detail routes, and list requests without search use stale while revalidate. A cached response is considered fresh for five minutes. Search and the daily endpoint try the network first and fall back to a cached response on a connection failure. The daily client checks the returned UTC date before displaying the bird.

On activation, an origin storage estimate above 50 MB clears the API cache. The cache controls in Settings can remove Cache Storage entries and re-register the worker. Offline indicators also use browser connectivity events and the health route. Current cache names and routing exceptions live in the [worker](../web/public/sw.js).
