# Changelog

## 0.10.1

- **Fixed AviCommons share cards for alphanumeric keys (`107/793` species):** Widened the AviCommons path regex in both `src/utils/catalogImage.js` and `web/src/composables/avicommons.ts` from `-\d+-` to `-[a-z0-9]+-` so `/v1.0/birds/image-proxy` and `isAviCommonsUrl()` accept all `793/793` entries (previously alphanumeric keys like `tunswa-AKom1aC695IZABRL-480.jpg` returned `403` and skipped the proxy). Increased `shareCard.ts` `loadImg` timeout from `4000 ms` to `8000 ms` to match the backend proxy deadline. Added regression tests validating every entry in `web/src/data/avicommons-lean.json` and verifying proxy routing for both numeric and alphanumeric URLs.
- **Fixed Settings → Storage → Offline catalog cache detection:** Updated `birdCacheKeys()` in `web/src/pages/settings.vue` to match `/^featherbase-(?:api|data)-v\d+$/` (matching `web/pwa/sw.js`) so the cached `featherbase-data-v1` JSON catalog (`catalog.json` / `birds.json`) size displays accurately and clears properly.
- **Desktop global search in top navigation:** Extracted `BirdSearch.vue` and mounted it inside `SiteNav.vue` immediately before the `···` menu on desktop (`>=1024px`) while keeping it on `/` below `1024px` (always one `#bird-search` in DOM), freeing the desktop chip bar across the full width.
- **Collector skill & AviCommons lean sync:** Updated `.agents/skills/collect-bird-images/SKILL.md` and `collect-and-compress.sh` to regenerate `web/src/data/avicommons-lean.json` (`pnpm avicommons:generate`) after image syncs alongside `../birdImages/assets/images/thumbs/`.
- **Removed experimental HD Voice (Kokoro-82M):** Deleted `kokoro-js`, its worker, modal, composable, CSP allowances (`'wasm-unsafe-eval'`, HuggingFace/jsDelivr, `blob:` media/workers), and Settings row while keeping built-in browser `speechSynthesis` narration intact. Drops `~23.8 MB` of WASM/JS build output and removes all `36` transitive `web/` production audit advisories (`sharp` / `tar`).

## 0.10.0

- **The frontend no longer needs a backend.** It loads `data/catalog.json` and `data/birds.json` from the images repository and runs search, filters, Discover, Bird of the Day, and species pages in the browser, using the same code as the API (`src/services/catalog.js`). The API and Netlify function are unchanged but no longer used by the site.
- Search results follow every keystroke, without the 300 ms delay or a server round trip.
- App pages open from the release saved by the service worker, and both data files are saved on install, so every species works offline. New releases install in the background and then offer to reload.
- First visits stay light: a species page or Bird of the Day downloads only that bird (`data/birds/<serial>.json`), and the service worker installs 3 seconds after the page has loaded.
- The group chips on the home page are there from the start, so the page no longer jumps on laptops and desktops.
- Netlify serves hashed assets as immutable and fonts with a one-week cache.
- Local Docker and `pnpm dev` read bird data and photos from the sibling `../birdImages` clone and never contact the CDN. Added `BIRD_DATA_DIR` and `VITE_ASSETS_BASE_URL`; removed `VITE_API_BASE_URL`, which the frontend no longer uses.
- Removed the image proxy fallback from the frontend. Share cards read photos directly from the CDN.

## 0.9.3

- **Desktop Bird Detail fold & spacing (`/bird/:id`)**: Split desktop layout into two vertical bands (`.bird-first-fold` and `.bird-second-fold`, `display: contents` below `1024px`) stacking **Habitat & Range** + **Diet** cleanly in the left column beside **Field Notes** in the right column (with `justify-content: space-evenly` spacing between Voice, Juvenile, and Similar in India), pushing **Classification & Reference** completely below the fold to eliminate card bisection across desktop and laptop heights. Added optional `part?: 'notes' | 'taxonomy'` prop to `BirdV3Monograph.vue`.
- **Desktop Settings cleanup (`/settings`)**: Removed the redundant header version pill (`.settings-hero-meta`) and miniature diagonal theme swatches; arranged **Appearance**, **Community**, and **Storage** (plus conditional **Install**) in the first column with **About** alone in the second column.
- **Mobile Settings & Bird Detail polish (`<=640px`)**: Raised mobile Settings typography to match the Birds section (`--text-2xl` title, `--text-sm` titles/labels/rows, `--text-xs` headers/descriptions, `42px` buttons, `nowrap` cache size) while preserving single-screen zero-scroll fit across all 5 phone viewports (`360×640` through `430×932`); increased mobile identification clamp from 3 to 4 lines on standard/tall phones and aligned **Plumage** swatches beside their label with hairline top divider and balanced vertical padding.
- **Active filter banner padding (`.lens-banner`)**: Restored horizontal and vertical padding (`16px 20px`) on desktop filtered catalog views (`/?group=...`, etc.).

## 0.9.2

- Made opening viewports responsive and bisection-free across **all phone, tablet, laptop, and desktop heights** (`360×640` through `1920×1080`):
  - **Home (`/`)**: Fluid `.home-opening--discover` layout on phones, tablets, and desktops (`calc(100svh - 56px)` on desktop with `svh`-scaled `3:2` BOTD media and fluid `Plumage Spotlight` cards) so all 4 `Plumage Spotlight` cards and captions fit uncut above the fold while `Field Insight` stays cleanly below.
  - **Bird Detail (`/bird/:id`)**: Moved mobile `Diet` cleanly below `.bird-overview` (preserving desktop 2-column order and leaving `.bird-gallery` untouched) so `Plumage` + `Size | Weight | Wingspan` close the phone opening viewport without bisecting `Diet`, and compacted desktop detail panel padding so `Habitat & Range` + `Diet` fit inside `740px+` laptop viewports.
  - **Settings (`/settings`)**: Redesigned mobile and desktop Settings spacing (compact horizontal `Light | Dark | Auto` pills, inline cache size, and streamlined `About` rows) so `/settings` fits on a single screen with zero vertical scrolling across phones, tablets, and laptops.
- Replaced the passive inline home install strip with an **exploration-triggered PWA Install Modal** (`InstallAppModal.vue` + `pwaInstall.ts`, supporting Chromium `beforeinstallprompt`, iOS Safari *Add to Home Screen*, and macOS Safari *Add to Dock…*) that invites engaged visitors once they scroll or navigate into the catalog, sharing zero-duplication `.app-modal` styles with `HdVoiceModal.vue`.
- Added Vitest unit tests (`pwaInstall.test.ts`) and an 8-viewport Playwright layout & PWA install regression matrix (`pnpm test:e2e` / `web/e2e/verify.mjs`) guarding Home, Bird Detail, and Settings against card bisection and unintended scroll.

## 0.9.1

- Fixed Netlify Functions CommonJS bundling (`[empty-import-meta]`) in `taxonomyGlossary.js` by importing `data/taxonomy_glossary.json` statically via ES module import attributes (`with { type: 'json' }`) with `node_bundler = "esbuild"`, resolving `500` responses on `GET /v1.0/birds/discover` and `GET /v1.0/birds/:id` in serverless deployments, and added an `esbuild` CommonJS bundle regression test.
- Resolved all full-repository Fallow `dead-code` findings (`36 → 0`), registered standalone Docker seed and Playwright E2E entry points in `.fallowrc.json`, annotated shared public contract types and `BaseRepository` primitives, and enabled frontend ESLint/Prettier checks in `.husky/pre-commit`.

## 0.9.0

- Launched the daily-rotating **Discover** home page (`/` + `GET /v1.0/birds/discover`, deterministic at `00:00 UTC` with `localStorage` & Service Worker caching): pairs **Bird of the Day** with a 4-card **Primary Plumage Spotlight** (`colors[0]`), an interactive **Field Insight** breakdown (8 themes across diet, migration, IUCN Red List, body size extremes, sanctuaries, encounter rate, habitats, and largest families), **Explore Family** with sanitized natural-history prose and a **Taxonomy 101** (`Aves → Order → Family → Genus → Species`) tooltip, **Sole Representatives in India**, and a full **Browse by Bird Group** (`65` groups) directory. Clicking **`All 650`** (`/?view=all`) opens the complete `#0001..` serial Field Index.
- Extended `GET /v1.0/birds` with allowlisted discovery facet filters (`palette`, `dietGuild`, `movement`, `iucn`, `bodySize`, `hotspot`, `rarity`, `habitatRealm`) sharing pure predicates (`matchesFacetFilters`) with `/discover` for exact 1:1 count parity, plus Active Lens headers (`lens`) and `totalSpecies` on `GET /v1.0/birds/groups`.
- Added `taxonomyMeta` (`Order` and `Family` common names + sanitized natural-history descriptions) to `GET /v1.0/birds/:id`, rendered as clean two-line rows with `ⓘ` popovers in **Classification & Reference**, and introduced a dedicated contrast-checked `--color-bg-taxonomy` mobile colophon tint across Light, Dark, and Midnight themes.
- Unified all detail-page explanations (IUCN badge, Range size, Movement/Presence in India, plumage swatches, and taxonomy triggers) onto a shared raised-surface `FieldTooltip` component without duplicate native browser tooltips.
- Refined list and detail UI: moved `SerialBadge` before `bird-row-name` (`[0001] Bird Name`) with matching line-box height across all 5 usages, updated desktop `.bird-nav-row` to show 4-digit neighbor serials (`‹ 0189` / `0191 ›`) without altering `.bird-gallery`, balanced desktop detail panel heights (`align-items: start`), replaced pill icons with crisp `→` / `↗` arrows, tightened outer viewport bezels, locked the mobile first-viewport fold so sections close cleanly without bisecting the next card, and updated **Settings → About** (`eBird, Wikipedia & LLMs`).
- Revamped **collector share cards** and **Bird of the Day** spotlight: gave the homepage **Bird of the Day** hero a dedicated contrast-checked surface (`--color-bg-botd`), UTC date kicker, scientific name, and desktop field-mark excerpt; filled the share card's outer `14px` frame solidly with each rarity tier's color (with no thin inner stroke), refined the masthead serial stamp into a crisp borderless `DM Mono 500` tonal badge, added a sunlit gold-kissed **Daily Edition** parchment treatment for Bird of the Day exports, and paired **Best Seen At** with **IUCN** status in the metadata strip.
- Added automatic **local-dump MongoDB reconciliation** (`AUTO_SYNC_LOCAL_DUMP=true` in Docker Compose + `created_at`/`updated_at` timestamp normalization) so local and Docker MongoDB stay synced whenever `data/local-dump/latest/manifest.json` updates.

## 0.8.0

- Replaced leading serial badges on species list rows and the live search dropdown with crisp **`48×36` (4:3)** lazy-loaded species thumbnails (`44×33` in dropdown, `object-position: center 25%`, `i-ph-bird` fallback for unphotographed species), moving the compact BOTD-style `<SerialBadge>` inline right after the bird name.
- Attached compact `thumbnail: { file, cdn }` metadata directly from the cached in-memory catalog index (`metaModel` bulk-loaded in parallel on cache warm — **0 extra DB queries per search/page**). Updated `docs/API.md`, `web/src/types/common.ts`, and backend tests.
- Added **0ms client-side Bird of the Day caching** in `localStorage` with automatic UTC midnight rollover and silent background refresh after 30 minutes (`stale-while-revalidate`).
- Fixed mobile Bird Details specs layout (Option A): single **3-column horizontal row** (`Size | Weight | Wingspan`) on `≤640px` so nothing peeks or clips behind the bottom nav bar, plus breathing room above the identification callout.

## 0.7.1

- Fixed mobile horizontal overflow on species detail pages by hiding inactive field/plumage tooltips (`visibility: hidden`), anchoring right-column tooltips inward, and guarding two-column metadata tracks with `minmax(0, 1fr)`.
- Removed decorative left icons from Settings section headings (`Appearance`, `Community`, `Storage`, `About`) and the `Diet` heading on species detail pages while keeping card content and diet chip icons.
- Refined plumage swatch dots (smaller, softer saturation at rest, crisp on hover/focus), tightened the mobile share stamp into a leaner flat control, and added extra horizontal breathing room to **Similar in India** chips.

## 0.7.0

- Completed v3 enrichment and ingestion through **`#650`** (`650 / 1,394` verified `fb-pipeline-v3.0` species, `647` with optimized images / `2,575` JPEGs synced to Atlas and local MongoDB).
- Added visual **plumage color swatches** (29 normalized colors from `#1–650`, borderless hover/focus dots) and **grouped diet food icons** (387 unique items across 20 safelisted Phosphor icon groups) on species detail pages.
- Added plain-English hover/focus tooltips for **Range size** (clarifying geographic area vs population count), **Movement**, and **Presence in India**, matching pipeline schema enums.
- Updated **Similar in India** chips to resolve and display `#serial` before the species name in a more compact pill layout.
- Refined **species share cards**: removed corner brackets on Legendary/Very Rare plates in favor of a concentric rounded double frame, removed the photo border (subtle natural shadow instead), and replaced the boxed stats strip with open editorial hairlines.
- Replaced static hourglass loading icons with a shared animated CSS spinner across navigation, export, and settings actions, and gated experimental Kokoro-82M **HD Voice** behind `VITE_ENABLE_HD_VOICE` (off by default due to slow mobile synthesis).
- Added localhost-only **Wiki Archive Markdown Explorer** and interactive visual **Taxonomy Tree Cladogram** (curved SVG branches, fullscreen toggle, Order focus filter, Data Health Flags, color/IUCN/seasonality charts, and Order/Family hover glossary from Wikipedia's *List of birds of India*).
- Collected `data/taxonomy_glossary.json` (28 orders, 117 families, 0 LLM tokens) and added `src/tests/localPipelineDoc.test.js` plus safelist/tooltip/diet/plumage regression tests.

## 0.6.1

- Redesigned species share cards with a theme-independent archival collector layout, FeatherBase mark and wordmark, bold serial pill, edge-to-edge 4:3 crop, 3-stat strip (`SIZE`, `WINGSPAN`/`WEIGHT`, `IUCN`/`GROUP`), and rarity-tiered borders with corner ticks. Fixed a canvas clipping race condition and image-load timeout fallback.
- Added an accessible global toast notification system (`AppToast`) wired to Settings (offline catalog clear, Midnight theme unlock), share card states, and HD Voice lifecycle events.
- Fixed HD Voice download progress tracking (tracks `.onnx` model bytes instead of latching at 99% on tiny metadata files), updated copy to `~95 MB one-time`, added an inline progress bar in Settings, suppressed the upgrade modal while a download is already in progress, and added unit tests for cache deletion.
- Unified desktop and mobile image-tag pill styling, expanded the tablet/iPad bottom navigation bar to full viewport width, and removed the eBird code label from the eBird link button on species detail pages.
- Added a live Playwright E2E verification suite (`web/e2e/verify.mjs`) covering search ranking, `colors[]`, `taxonomyCounts`, service worker headers, mobile Settings/HD Voice download, mobile/desktop layout, and real PNG share card generation.

## 0.6.0

- Upgraded species `#401–500` (batches `41–50`) to `fb-pipeline-v3.0`, bringing verified catalog coverage to `510 / 1,394` species.
- Migrated `colors` from comma-separated strings to normalized lowercase arrays across MongoDB Atlas, local snapshots, Docker, pipeline schemas, and the frontend.
- Added MongoDB indexes (`serialNumber`, collation on `family`/`commonGroup`/`order`), parallelized bird detail fetches, HTTP `Cache-Control` headers, and a cached in-memory catalog index with 5-tier relevance ranking and `taxonomyCounts` (`Order`, `Family`, `Group`) in **Classification & Reference**.
- Added read-aloud narration with smart online/offline voice selection and an opt-in offline **HD Voice** Web Worker tier (zero initial bundle impact, Settings management card, and a 2-listen upgrade prompt).
- Fixed desktop BOTD `3:2` framing, desktop/mobile image-tag pill placement, desktop masthead padding/tagline polish, fused mobile serial/share stamp button, collapsible 3-line mobile identification text, and organic field-guide section icons and washes.
- Hardened PWA caching and CSP: precached self-hosted fonts, runtime-cached on-demand HD Voice assets, skipped caching `success: false` responses, bypassed stale HTTP cache on TTL refreshes, pruned legacy/old API caches, and set explicit static `Cache-Control` headers in Express.

## 0.5.0

- Share an uncropped species card with a caption and direct species link. Save the image and copy the caption for WhatsApp chats or Status when the receiving app needs manual attachment.
- Use matching icon actions for sharing and offline storage in Settings. Updated FeatherBase’s description to focus on its species catalog and field identification.
- Unified desktop and mobile photo controls, compacted the desktop species page, and softened the search outline. The installed app paints the bottom safe area to match the active theme.
- Patched frontend and backend dependencies, restricted the catalog image proxy, and kept internal error details out of public API responses.

## 0.4.0

- Refined the desktop menu, mobile navigation, and Settings layout. Simplified the PWA update banner and made the three themes more consistent.
- Redesigned species details and share cards with catalog badges, conservation explanations, and rarity colors. Added a five-step size scale beside the recorded measurements.
- Fit whole photos in a 4:3 phone gallery and separated photo controls from numbered species navigation. At the bottom of a mobile detail page, swipe up again or tap to open the next species.
- Added mobile search hints for common names, scientific names, catalog numbers, and taxonomy.
- Simplified the Bird of the Day card and flattened Field Index rows with straight separators. Added mobile previews to the README.

## 0.3.2

- Compacted the desktop homepage header and aligned the wordmark and subtitle with the bird mark.

## 0.3.1

- Grouped Birds and Settings at the right edge of the desktop top bar.

## 0.3.0

- Placed search beside the bird mark on phones. Tightened the Bird of the Day card and Field Index rows so more species fit on the first screen.
- Made search cover the full catalog while keeping group filters on the Field Index.
- Matched the phone navigation and gesture area to the active theme and added a branded startup screen.
- Added a dismissible browser install banner and automatic updates for installed sessions. The offline app shell updates as a unit and preserves saved preferences.

## 0.2.0

- Added desktop top navigation, a new bird mark and install icons, and a homepage with search beside the wordmark on desktop.
- Added search loading and retry feedback, with cancellation of outdated queries.
- Improved light theme contrast and placed the photo gallery controls below the image.
- Prepared the daily share card in advance and added a clear follow-up action when the browser needs a fresh tap. Settings now displays the app version.
- Added a pre-push quality gate and detailed Fallow reports in CI. Local frontend development now defaults to port 8418.
