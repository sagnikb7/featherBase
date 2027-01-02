---
name: post-catalog-refresh
description: >-
  Comprehensive post-ingestion audit and refresh workflow for FeatherBase once
  all ~1,394 Indian bird species are imported into MongoDB and
  data/local-dump/latest/birds.json. Activate whenever the user asks to
  recompute plumage color hex codes, diff new diet icons/guilds, expand
  MONOTYPIC_INDIA_FAMILIES, normalize legacy order typos, refresh the taxonomy
  glossary, regenerate the AviCommons lean lookup JSON, or unlock the
  full-catalog Discover page features.
---

# FeatherBase Post-Catalog Refresh (~1,394 Species)

Run this workflow after all remaining passerine batches (`#701–1394`) are ingested, verified against eBird, image-synced, and dumped locally via `pnpm db:sync-local`. Everything in Phases 1–4 runs **100% offline** against `data/local-dump/latest/birds.json` and `data/local-dump/latest/meta.json` (zero live MongoDB reads needed).

## Pre-Flight Check

Confirm the local snapshot is complete before running diffs:

```sh
node -e '
const fs = require("node:fs");
const m = JSON.parse(fs.readFileSync("data/local-dump/latest/manifest.json", "utf8"));
console.log(JSON.stringify(m, null, 2));
'
```

- Expect `birdsCount` ≈ `1394` (and `maxSerial` = `1394`).
- If `manifest.json` is stale, ask the user before running `pnpm db:sync-local` (live Atlas read).

---

## Golden Rules (Do Not Violate)

1. **Append-only for established assets**: Do **not** rework the existing `29` plumage colors in `web/src/utils/plumageColors.ts` or the existing `387` mapped diet terms in `web/src/utils/dietIcons.ts`. Only diff and append genuinely new values.
2. **Keep `matchesFacetFilters` as the single source of truth**: Every new palette color, diet guild regex, hotspot, or filter in `src/services/discoverFacets.js` must live in `matchesFacetFilters` so `/v1.0/birds/discover` counts and `/v1.0/birds` totals never drift.
3. **Zero client bundle bloat**: Keep `data/taxonomy_glossary.json` (~70 KB) strictly server-side (`src/services/taxonomyGlossary.js`). Never import it in `web/`.
4. **Update contract tests & docs in the same pass**: Whenever facets, colors, diet icons, or glossary entries change, update the matching unit tests and `docs/pipeline-explainer.html` (`PLUMAGE_HEX_MAP` + snapshot note).
5. **No live DB writes without approval**: Propose DB normalization mutations (e.g., `Pteroclidiformes` → `Pterocliformes`) as a dry-run report first; execute only after explicit user confirmation.

---

## Phase 1 — Plumage Color Hex Codes & Palette Audit

**Files involved**:
- [`web/src/utils/plumageColors.ts`](../../../web/src/utils/plumageColors.ts) (`PLUMAGE_SWATCH_SNAPSHOT_COUNT`, `PLUMAGE_COLOR_HEX` — currently `650` / `29` colors, fallback `#9aa1a8`)
- [`src/services/discoverFacets.js`](../../../src/services/discoverFacets.js) (`PALETTES` — 7 palettes: `sapphire`, `emerald`, `rufous`, `amber`, `crimson`, `snowy`, `obsidian`)
- [`docs/pipeline-explainer.html`](../../../docs/pipeline-explainer.html) (`PLUMAGE_HEX_MAP` + `#tax-snapshot-note`)
- [`web/tests/plumageColors.test.ts`](../../../web/tests/plumageColors.test.ts)

**Run offline diff**:

```sh
node --input-type=module -e '
import fs from "node:fs";
const birds = JSON.parse(fs.readFileSync("data/local-dump/latest/birds.json", "utf8"));
const ts = fs.readFileSync("web/src/utils/plumageColors.ts", "utf8");
const known = new Set([...ts.matchAll(/^\s*'"'"'([^'"'"']+)'"'"':\s*'"'"'#[0-9a-f]{6}'"'"'/gim)].map(m => m[1].toLowerCase()));
const counts = new Map();
for (const b of birds) {
  const arr = Array.isArray(b.colors) ? b.colors : (typeof b.colors === "string" ? b.colors.split(",") : []);
  for (const raw of arr) {
    const k = String(raw ?? "").trim().toLowerCase();
    if (k) counts.set(k, (counts.get(k) || 0) + 1);
  }
}
const missing = [...counts.entries()].filter(([k]) => !known.has(k)).sort((a, b) => b[1] - a[1]);
console.log(`Total birds: ${birds.length} | Unique colors: ${counts.size} | Known: ${known.size} | New/Missing: ${missing.length}`);
console.table(missing.map(([color, count]) => ({ color, count })));
'
```

**Actions**:
1. Add each new valid color (e.g., `indigo`, `turquoise`, `gold`, `silver`, `russet`) with a natural ornithological hex to **both** `PLUMAGE_COLOR_HEX` in `web/src/utils/plumageColors.ts` and `PLUMAGE_HEX_MAP` in `docs/pipeline-explainer.html`.
2. Bump `PLUMAGE_SWATCH_SNAPSHOT_COUNT` to the full ingested count (e.g., `1394`) and update `#tax-snapshot-note` in `docs/pipeline-explainer.html`.
3. Update `PALETTES` in `src/services/discoverFacets.js` if any new color belongs in an existing palette (e.g., `indigo` / `turquoise` → `sapphire`, `gold` → `amber`, `russet` → `rufous`) so Discover palette counts stay accurate.
4. Keep swatches legible against Light, Dark, and Midnight themes; run `web/tests/plumageColors.test.ts` and `web/tests/themeContrast.test.ts`.

---

## Phase 2 — Diet Icons & Ecological Guilds Audit

**Files involved**:
- [`web/src/utils/dietIcons.ts`](../../../web/src/utils/dietIcons.ts) (`DIET_ICON_SNAPSHOT_COUNT`, `DIET_ICON_UNIQUE_COUNT`, `DIET_ICON_GROUPS` — currently `650` / `387` unique terms / `20` groups, fallback `i-ph-fork-knife`)
- [`web/uno.config.ts`](../../../web/uno.config.ts) (safelist any **new** `i-ph-*` icon classes!)
- [`src/services/discoverFacets.js`](../../../src/services/discoverFacets.js) (`DIET_GUILDS` regexes — currently `invertebrates`, `aquatic`, `granivore`, `shellfish`, `carnivore`, `frugivore`, `scavenger`, `nectar`)
- [`web/tests/dietIcons.test.ts`](../../../web/tests/dietIcons.test.ts)

**Run offline diff**:

```sh
node --input-type=module -e '
import fs from "node:fs";
const birds = JSON.parse(fs.readFileSync("data/local-dump/latest/birds.json", "utf8"));
const ts = fs.readFileSync("web/src/utils/dietIcons.ts", "utf8");
const known = new Set([...ts.matchAll(/^\s*'"'"'([^'"'"']+)'"'"',$/gm)].map(m => m[1].trim().toLowerCase()));
const counts = new Map();
for (const b of birds) {
  const arr = Array.isArray(b.diet) ? b.diet : [];
  for (const raw of arr) {
    const k = String(raw ?? "").trim().toLowerCase();
    if (k) counts.set(k, (counts.get(k) || 0) + 1);
  }
}
const missing = [...counts.entries()].filter(([k]) => !known.has(k)).sort((a, b) => b[1] - a[1]);
console.log(`Total birds: ${birds.length} | Unique diet terms: ${counts.size} | Mapped: ${known.size} | Unmapped: ${missing.length}`);
console.log(missing.slice(0, 60).map(([t, c]) => `${c}x  ${t}`).join("\n"));
'
```

**Actions**:
1. Append every unmapped term into its matching group in `DIET_ICON_GROUPS` (alphabetical order within each group). Only create a new group if genuinely distinct, and safelist its `i-ph-*` class in `web/uno.config.ts`.
2. Update `DIET_ICON_SNAPSHOT_COUNT` and `DIET_ICON_UNIQUE_COUNT`.
3. Audit `DIET_GUILDS` regexes in `src/services/discoverFacets.js` for passerine-specific diets that might miss current regexes (e.g., `pine seeds`, `mistletoe berries`, `flower nectar`, `scale insects`, `aphids`, `cambium`, `sap`, `bamboo seeds`).

---

## Phase 3 — Taxonomy Glossary, Monotypic Families & Order Integrity

**Files involved**:
- [`data/taxonomy_glossary.json`](../../../data/taxonomy_glossary.json) (generated by [`src/scripts/fetch-taxonomy-glossary.js`](../../../src/scripts/fetch-taxonomy-glossary.js))
- [`src/services/taxonomyGlossary.js`](../../../src/services/taxonomyGlossary.js) (`ORDER_ALIASES`, `ORDER_GLOSSARY`, `MONOTYPIC_INDIA_FAMILIES` — currently 13 non-passerine families)
- [`src/scripts/build-species-list.js`](../../../src/scripts/build-species-list.js) (permanent taxonomic overrides)

**Run offline audit**:

```sh
node --input-type=module -e '
import fs from "node:fs";
const birds = JSON.parse(fs.readFileSync("data/local-dump/latest/birds.json", "utf8"));
const glossary = JSON.parse(fs.readFileSync("data/taxonomy_glossary.json", "utf8"));
const orders = new Map();
const families = new Map();
for (const b of birds) {
  const o = String(b.order || "").trim();
  const f = String(b.family || "").trim();
  if (o) orders.set(o, (orders.get(o) || 0) + 1);
  if (f) families.set(f, (families.get(f) || 0) + 1);
}
const missingOrders = [...orders.keys()].filter(o => !glossary.orders?.[o]);
const missingFamilies = [...families.keys()].filter(f => !glossary.families?.[f]);
const singletonFamilies = [...families.entries()].filter(([, c]) => c === 1).map(([f]) => f).sort();
console.log("Orders:", orders.size, "| Missing from glossary:", missingOrders);
console.log("Families:", families.size, "| Missing from glossary:", missingFamilies);
console.log("Single-species families in catalog:", singletonFamilies.length, singletonFamilies);
console.log("Pteroclidiformes count:", orders.get("Pteroclidiformes") || 0);
console.log("Podargidae orders:", [...new Set(birds.filter(b => b.family === "Podargidae").map(b => b.order))]);
'
```

**Actions**:
1. If any new orders or families are missing from `data/taxonomy_glossary.json`, re-run `node src/scripts/fetch-taxonomy-glossary.js` and add curated entries in `ORDER_GLOSSARY` if any new order appeared.
2. Audit `singletonFamilies` against `MONOTYPIC_INDIA_FAMILIES` in `src/services/taxonomyGlossary.js` — add genuine single-species Indian passerine families (e.g., `Tichodromidae`, `Irenidae`, `Bombycillidae`, `Elachuridae`, `Regulidae`, and confirm `Pnoepygidae` count in the actual catalog). Keep non-monotypic families that merely happen to have 1 record out unless verified.
3. Check for legacy order typos (`Pteroclidiformes` → `Pterocliformes`, and `Podargidae` order alignment `Podargiformes` vs. `Caprimulgiformes`). Draft a dry-run migration script and ask for user approval before mutating MongoDB.
4. Check `src/scripts/build-species-list.js` for a permanent override map covering `#667` (`Larus giganteus` → `Lanius giganteus` / `chgshr3` / `Passeriformes` / `Laniidae`) and any other resolved rows from the remaining 7 taxonomic flags in `DataCollector/PIPELINE_LEDGER.md` (`#785`, `#811`, `#837`, `#925`, `#927`, `#942`, `#963`).

---

## Phase 4 — Catalog Coverage & Media Parity Audit

Run one script to check biometric coverage, `similarSpecies[]` internal resolution, and thumbnail/image parity:

```sh
node --input-type=module -e '
import fs from "node:fs";
const birds = JSON.parse(fs.readFileSync("data/local-dump/latest/birds.json", "utf8"));
const meta = JSON.parse(fs.readFileSync("data/local-dump/latest/meta.json", "utf8"));
const n = birds.length;
const pct = (c) => `${c}/${n} (${((c / n) * 100).toFixed(1)}%)`;
const hasWeight = birds.filter(b => b.weightG?.min || b.weightG?.max).length;
const hasWingspan = birds.filter(b => b.wingspanCm?.min || b.wingspanCm?.max).length;
const names = new Set(birds.map(b => String(b.name || "").trim().toLowerCase()));
let simTotal = 0, simResolved = 0;
for (const b of birds) {
  for (const s of (b.similarSpecies || [])) {
    simTotal += 1;
    if (names.has(String(s || "").trim().toLowerCase())) simResolved += 1;
  }
}
const missingThumbs = meta
  .filter(m => m.imageStatus === "complete" && !fs.existsSync(`../birdImages/assets/images/thumbs/${m.serialNumber}.webp`))
  .map(m => m.serialNumber);
const unavailable = meta.filter(m => m.imageStatus === "no_images_available").map(m => m.serialNumber);
console.log("Weight coverage:", pct(hasWeight));
console.log("Wingspan coverage:", pct(hasWingspan));
console.log(`similarSpecies resolved: ${simResolved}/${simTotal} (${simTotal ? ((simResolved / simTotal) * 100).toFixed(1) : 0}%)`);
console.log("Complete meta missing .webp thumb:", missingThumbs.length, missingThumbs.slice(0, 20));
console.log("no_images_available:", unavailable);
'
```

- If `missingThumbs` is non-empty, regenerate with `pnpm thumbs:generate` (requires `cwebp`).
- Regenerate the AviCommons lean lookup JSON for Netlify deployments from the archived `data/avicommons/2026.json` snapshot (current baseline: `793/800` matched, including the `#248` → `lessap2` override):
  ```sh
  pnpm avicommons:generate
  ```
  Inspect any newly unmatched species logged by the script (or download a newer annual snapshot from `https://avicommons.org/<year>.json` if available).
- Note whether `weightG` and `wingspanCm` coverage exceeds `85%` (unlocks Biometric Extremes v2) and whether `similarSpecies[]` resolution is high enough for the daily Lookalike Pair card.

---

## Phase 5 — Discover Page Expansion (Post-1,394 Roadmap)

Reference [`docs/HOMEPAGE_DISCOVER_PLAN.md`](../../../docs/HOMEPAGE_DISCOVER_PLAN.md) section 3.2 and implement only what the user approves:

1. **Seasonal Calendar Banner** (*"Arriving This Month in India"*):
   - Oct–Feb: Palearctic & Himalayan Winter Arrivals
   - Mar–May: Spring Passage & Pre-Monsoon Breeders
   - Jun–Sep: Southwest Monsoon Specialists
2. **Expanded Regional Hotspots (`HOTSPOTS` in `src/services/discoverFacets.js`)**:
   - Western Ghats Shola Sky-Islands (`sholicola`, laughingthrushes, Nilgiri flycatcher/pipit)
   - Andaman & Nicobar Island Endemics
   - Trans-Himalayan Ladakh & Spiti
   - Mishmi Hills & Eastern Arunachal
   - Thar Desert & Tal Chhapar
3. **New Insight Themes**:
   - *Pollinators & Seed Dispersers* (sunbirds, spiderhunters, flowerpeckers, leafbirds, bulbuls)
   - *Biometric Extremes v2* (weight & wingspan scale from ~4–5 g to >12 kg, once coverage >85%)
4. **"Often Confused With" Field Pair of the Day**:
   - Link `similarSpecies[]` entries to internal `/bird/:serial` cards for side-by-side field-mark comparisons.

---

## Verification Gate (Mandatory Before Finishing)

Run targeted tests first, then the repo quality gate:

```sh
node --test src/tests/discover.test.js src/tests/dataPipeline.test.js src/tests/pipeline-status.test.js
pnpm --dir web test -- plumageColors dietIcons discover themeContrast
pnpm check
pnpm quality:gate
```

Finish by updating:
- [`DataCollector/PIPELINE_LEDGER.md`](../../../DataCollector/PIPELINE_LEDGER.md)
- [`docs/pipeline-explainer.html`](../../../docs/pipeline-explainer.html) (`PLUMAGE_HEX_MAP`, snapshot note, KPIs)
- [`docs/HOMEPAGE_DISCOVER_PLAN.md`](../../../docs/HOMEPAGE_DISCOVER_PLAN.md) (check off completed items in §3.1 / §3.2)
- [`docs/FEATURES.md`](../../../docs/FEATURES.md) (if any new Discover modules, entry points, or tests were added)
