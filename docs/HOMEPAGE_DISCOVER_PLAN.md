# Homepage Daily Discover Architecture & Full-Checklist Expansion Plan

This document records the architecture, ornithological guardrails, and future expansion roadmap for FeatherBase's daily-rotating **Discover** home page (`/`). Update and extend this plan as the remaining passerine species batches (`#651–1394`) are imported into the catalog.

---

## 1. Current Architecture (`#0001–#0650` Foundation)

### Entry Points
| Layer | File | Responsibility |
| --- | --- | --- |
| Taxonomy glossary & sanitization | [`src/services/taxonomyGlossary.js`](../src/services/taxonomyGlossary.js) | Loads [`data/taxonomy_glossary.json`](../data/taxonomy_glossary.json) once in memory, strips outdated Wikipedia species-count sentences, and attaches verified `commonName` + `description` for all 28 Indian avian orders and 117 families. |
| Daily facets & filter predicates | [`src/services/discoverFacets.js`](../src/services/discoverFacets.js) | Single source of truth for primary plumage palettes, 8 interactive Field Insight chart themes, eligible Family Spotlights, Singular Lineages, and `matchesFacetFilters()` used by both `/discover` and `/v1.0/birds`. |
| Catalog index, search & daily pick | [`src/services/catalog.js`](../src/services/catalog.js) | Pure functions over an in-memory catalog, free of MongoDB and Node so they can also run in the browser |
| API caching & projection | [`src/services/birdService.js`](../src/services/birdService.js) | Computes `discover:${day}` (`NodeCache`, UTC `YYYY-MM-DD`) and serves `lens` descriptors on filtered `GET /v1.0/birds` requests. |
| Client UTC cache | [`web/src/composables/discover.ts`](../web/src/composables/discover.ts) | `localStorage` SWR cache (`featherbase-daily-discover`) gated by `day === todayKey()` (UTC midnight rollover). |
| Home view controller | [`web/src/pages/index.vue`](../web/src/pages/index.vue) | Manages the 3 home modes (`Discover` on `/`, full `#0001..` Field Index on `/?view=all`, and Active Lens filtered results on any filter query param). |
| Discover modules UI | [`web/src/components/DiscoverHome.vue`](../web/src/components/DiscoverHome.vue), [`discover.css`](../web/src/styles/components/discover.css) | Renders Plumage Spotlight, Interactive Field Insight bars, Explore Family, Singular Lineages, and the full-index gateway bar. |

### Core Design & Scientific Rules
1. **Dynamic Live Denominators**: Never hardcode `"650"` or static percentages of "all Indian birds" in copy. Every insight headline computes `{count} of {totalSpecies} documented species ({pct}%)` dynamically from `catalogIndex.items.length`.
2. **1:1 Count Parity**: `buildDailyDiscover()` and `getAllBirds()` share `matchesFacetFilters()` so clicking any card CTA or chart bar always opens the exact integer `pagination.total` shown on the card.
3. **Primary Plumage (`colors[0]`) + Photo Guardrail**: Visual spotlights match `primaryColor` (`colors[0]`) rather than `anyColors` (`colors.includes(...)`, which pulls in yellow-eyed owls/raptors) and filter preview cards to `thumbnail !== null` so unphotographed archival taxa (`#33` Pink-headed Duck, `#64` Manipur Bush Quail, `#65` Himalayan Quail) never render broken hero frames.
4. **Glossary Sanitization**: `sanitizeFamilySummary()` strips Wikipedia's `"There are X species... in India"` sentences so partially imported families or recent taxonomic splits never contradict live catalog badges.
5. **Zero Client Bundle Bloat**: `data/taxonomy_glossary.json` (~70 KB) stays strictly server-side; the browser receives only today's ~4 KB `GET /v1.0/birds/discover` payload and per-bird `taxonomyMeta`.

---

## 2. Current Daily UTC Rotation Lineup

All selections derive deterministically from UTC `YYYY-MM-DD`:

1. **Bird of the Day** (`GET /v1.0/birds/daily`, SHA-256 UTC seed, skips `imageStatus === 'no_images_available'`).
2. **Primary Plumage Spotlight** (`utcDayNumber % 7`):
   - `sapphire` (`blue, violet`) · `emerald` (`green`) · `rufous` (`rufous, chestnut, cinnamon, rufous-chestnut`) · `amber` (`yellow, orange`) · `crimson` (`pink, crimson, red, maroon`) · `snowy` (`white`) · `obsidian` (`black`).
3. **Interactive Field Insight** (`utcDayNumber % 8`):
   - `diet` (Dietary Guilds) · `movement` (Migration Strategies) · `iucn` (Red List Watch) · `size` (Body Size + Smallest/Largest `lengthCm` Extremes) · `hotspot` (8 Canonical Indian Landscapes) · `rarity` (1–5 Field Difficulty) · `habitat` (5 Habitat Realms) · `families` (Most Diverse Families).
4. **Explore Family Spotlight**:
   - Cycles through all catalog families where `liveCount >= 4` and `cleanDescription.length >= 80` (33 families at 650 species; automatically expands toward ~65+ families as passerines arrive).
5. **Singular Lineages ("Sole Representatives in India")**:
   - Daily trio chosen from `MONOTYPIC_INDIA_FAMILIES` (`liveCount === 1`), highlighting evolutionary one-offs like Ibisbill, Crab-Plover, Masked Finfoot, Osprey, Eurasian Hoopoe, and Yellow-rumped Honeyguide.

---

## 3. Phase 2 Expansion Playbook (When All ~1,394 Species Arrive)

Currently `#0001–#0650` covers all Indian non-passerines (~631 spp.) plus the earliest 6 passerine families (19 spp.). Once batches `#0651–#1394` (~740 songbirds across 53 passerine families: flycatchers, warblers, babblers, thrushes, sunbirds, finches, munias, larks, wagtails, corvids, etc.) are imported, unlock the following high-delight additions:

### 3.1 Data & Asset Refresh Checklist at Full Checklist Completion
- [ ] **Re-audit Plumage Swatches**: Diff all normalized `colors` across `#1–1394` against [`web/src/utils/plumageColors.ts`](../web/src/utils/plumageColors.ts) and add any new passerine color terms (e.g., `indigo`, `turquoise`, `gold`, `silver`, `russet`) to `PLUMAGE_COLOR_HEX` and `PALETTES` in `discoverFacets.js`.
- [ ] **Append New Diet Terms**: Diff newly introduced `diet[]` strings against [`web/src/utils/dietIcons.ts`](../web/src/utils/dietIcons.ts) (without reworking the initial 387 terms) and verify `DIET_GUILDS` regexes cover specialized passerine diets (pine seeds, mistletoe berries, flower nectar, scale insects).
- [ ] **Expand `MONOTYPIC_INDIA_FAMILIES`**: Audit all 53 newly imported passerine families in `taxonomy_glossary.json` and add genuine single-species Indian passerine families (such as `Tichodromidae` Wallcreeper, `Irenidae` Asian Fairy-bluebird, `Bombycillidae` Bohemian Waxwing, `Elachuridae` Spotted Elachura, `Pnoepygidae` Wren-babblers if monotypic, `Regulidae` Goldcrest) to `MONOTYPIC_INDIA_FAMILIES`.
- [ ] **Normalize Legacy Order Typos in DB**: Normalize the 2 `Pteroclidiformes` records to `Pterocliformes` and align `Podargidae` order (`Podargiformes` vs `Caprimulgiformes`) so Order-level charts can be added cleanly.

### 3.2 New Modules & Insight Themes to Add at ~1,394 Species
1. ** Seasonal Calendar Banner ("Arriving This Month in India")**:
   - Map `seasonalityInIndia` + `migrationStatus` to Indian birding seasons:
     - **Oct–Feb**: *Palearctic & Himalayan Winter Arrivals* (warblers, rubythroats, wagtails, waterfowl, shorebirds).
     - **Mar–May**: *Spring Passage & Pre-Monsoon Breeders* (cuckoos, pittas, paradise-flycatchers).
     - **Jun–Sep**: *Southwest Monsoon Specialists* (Jacobin Cuckoo, Lesser Florican, Masked Booby, storm-petrels).
2. **Expanded Regional Hotspot & Endemic Zones (`?hotspot=`)**:
   - Add dedicated passerine-rich biodiversity zones to `HOTSPOTS` in `discoverFacets.js`:
     - **Western Ghats Shola Sky-Islands** (`sholicola`, laughingthrushes, nilgiri flycatcher/pipit)
     - **Andaman & Nicobar Island Endemics**
     - **Trans-Himalayan Ladakh & Spiti** (snowfinches, rosefinches, accentors, choughs)
     - **Mishmi Hills & Eastern Arunachal** (wren-babblers, fulvettas, parrotbills)
     - **Thar Desert & Tal Chhapar**
3. **Theme 9 — Pollinators & Seed Dispersers Spotlight**:
   - Once Sunbirds (`Nectariniidae`), Spiderhunters, Flowerpeckers (`Dicaeidae`), Leafbirds (`Chloropseidae`), and Bulbuls (`Pycnonotidae`) are in the DB, `nectar` and `frugivore` guilds will surge — add an ecological *"Forest Builders & Pollinators"* insight card.
4. **Theme 10 — Biometric Extremes v2 (Weight & Wingspan)**:
   - Once `weightG` and `wingspanCm` coverage crosses >85% across the full checklist, add a *"Featherweights vs. Titans"* comparative scale (from ~4–5 g Fire-capped Tit / Pale-billed Flowerpecker up to >12 kg Himalayan Griffon / Sarus Crane).
5. **"Often Confused With" Field Pair of the Day**:
   - At 1,394 species, nearly 100% of `similarSpecies[]` entries will resolve to internal `/bird/:serial` records — enabling a daily **Lookalike Comparison Card** (*Side-by-side field marks: Indian Cormorant vs. Little Cormorant*, *Blyth's Reed Warbler vs. Clamorous Reed Warbler*).
