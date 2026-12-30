# Feature map

Search by feature name, route, or code symbol. Start with the entry point, trace its dependencies, then open the nearest test. The [API contract](API.md), [design system](../DESIGN.md), and [bird data playbook](AI_WORKFLOWS.md) cover requirements that cut across features.

| Feature | Entry points | Behavior and checks |
| --- | --- | --- |
| Field Index, search, filters, pagination | [Home](../web/src/pages/index.vue), [shared bird row](../web/src/components/BirdListRow.vue), [bird routes](../src/routes/birdRouter.js), [validator](../src/validators/birdValidator.js), [service](../src/services/birdService.js) | `getAllBirds` and `buildSearchFilterFromLists`. See [search tests](../src/tests/birdService.search.test.js), [filter tests](../src/tests/birdService.filter.test.js), [validator tests](../src/tests/birdValidator.test.js), and [HTTP checks](../src/tests/dailyBird.test.js). Homepage search waits 300 ms and queries the full catalog. Group chips filter the Field Index and its pagination. |
| Bird of the Day, daily sharing | [Controller](../src/controllers/birdController.js), [service](../src/services/birdService.js), [client helper](../web/src/composables/botd.ts), [Home](../web/src/pages/index.vue), [Settings](../web/src/pages/settings.vue) | `GET /v1.0/birds/daily` and `fetchDailyBird`. The backend selects from existing serials by UTC date. The client rejects an older day from offline cache and stores the accepted serial in session storage for the detail badge. See [API tests](../src/tests/dailyBird.test.js) and [client tests](../web/tests/botd.test.ts). |
| Species detail, gallery, image delivery | [Species page](../web/src/pages/bird/%5Bid%5D.vue), [BirdImage](../web/src/components/BirdImage.vue), [detail loader](../web/src/composables/birdDetail.ts), [service](../src/services/birdService.js) | `GET /v1.0/birds/:id` uses the public serial and joins image metadata. On phones, the gallery arrows show and open the previous and next available serials, and are disabled at the catalog boundaries. The current species stays open on failure. See [next-species tests](../web/tests/birdDetail.test.ts). Check the gallery and first-screen facts at wide and narrow widths. |
| Taxonomy, colors, conservation, rarity | [Bird model](../src/models/birdBasicModel.js), [group colors](../web/src/composables/groupColor.ts), [IUCN chips](../web/src/composables/iucn.ts), [rarity](../web/src/composables/rarity.ts), [bird types](../web/src/types/common.ts) | Preserve the same group color across routes and keep verified fields distinct from generated descriptions. |
| Trading cards, Midnight unlock | [Card renderer](../web/src/composables/shareCard.ts), [Settings](../web/src/pages/settings.vue), [theme store](../web/src/composables/settings.ts) | The Canvas renderer produces a 630×880 card at 2×. Native sharing sends the uncropped PNG and a caption containing the species URL. When an app or browser requires manual attachment, the user can save the PNG and copy the same caption. Settings confirms a successful share before unlocking Midnight. Follow the [share card design](../DESIGN.md#7-share-card-system) when changing a card. |
| Navigation, styles, responsive layout | [App shell](../web/src/App.vue), [SiteNav](../web/src/components/SiteNav.vue), [tokens](../web/src/styles/tokens.css), [CSS entry point](../web/src/styles/main.css) | Keep the mobile layouts, touch targets, safe areas, and reduced motion support in [DESIGN.md](../DESIGN.md). |
| PWA, offline, install, local cache | [Service worker](../web/pwa/sw.js), [manifest](../web/public/manifest.json), [release build](../web/pwa/build.ts), [updates](../web/src/composables/pwaUpdate.ts), [install banner](../web/src/components/InstallBanner.vue), [Settings](../web/src/pages/settings.vue) | Review installation, updates, and offline behavior in [PWA caching](#pwa-caching). |
| Admin bird edits | [Bird routes](../src/routes/birdRouter.js), [admin auth](../src/middlewares/adminAuth.js), [service](../src/services/birdService.js) | `PATCH /v1.0/birds/:id` requires a token, uses a field allowlist, and merges individual verification keys. See the [API contract](API.md#admin-update) and [HTTP checks](../src/tests/dailyBird.test.js). |
| Data import and verification | [Scripts](../src/scripts/), [source batches](../data/birds/), [taxonomy reference](../DataCollector/ebird.csv), [bird model](../src/models/birdBasicModel.js) | Import, enrich, migrate, and verify are database operations. Use the [bird data playbook](AI_WORKFLOWS.md). |
| Development and hosting | [Express app](../src/app.js), [standalone entry](../index.js), [Vite config](../web/vite.config.ts), [Netlify function](../netlify/functions/api.mjs), [Render config](../render.yaml) | The standalone server and Netlify function share the Express app. Vite proxies development API calls. |

## Search examples

On the homepage, enter `0001` for an exact catalog number, `Whistling` for a common-name word prefix, or `Dendrocygna` for a scientific-name word prefix. The same search box accepts taxonomy prefixes such as `Ducks`, `Anatidae`, or `Anseriformes`. Text queries need at least three characters. Pasting old numbers such as `#0001` works in the homepage search. A selected chip only filters the Field Index. See [the API search contract](API.md#list-and-search) for matching and pagination rules.

```bash
rg -n 'fetchDailyBird|getDailyBird|/daily' src web/src web/tests
rg -n 'buildSearchFilterFromLists|commonGroup' src/services src/tests
rg -n 'SHELL_CACHE|API_CACHE|controllerchange' web/pwa web/src/composables
```

## PWA caching

Production builds publish `/sw.js` with a release ID derived from the package version and build contents. The worker preloads matching HTML and assets before taking control. It retains the previous shell for open tabs and keeps the compatible bird API cache. Test against a production build served on HTTPS or localhost.

Installed sessions reload when next brought to the foreground after an update is ready. Browser tabs can reload from the update banner. The first installation claims the page without reloading. The home install banner appears when the browser offers an install prompt or iOS installation instructions apply. Dismissing it hides it for 14 days.

Groups, numeric bird details, and unsearched lists use stale while revalidate with a five-minute freshness window. Search and Bird of the Day try the network first, then cached data. The daily client checks the UTC date before displaying a cached bird. Settings can clear saved bird data while keeping the offline app shell and preferences.
