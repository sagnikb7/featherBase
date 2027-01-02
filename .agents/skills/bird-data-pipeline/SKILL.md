---
name: bird-data-pipeline
description: >-
  Stateful, AI-orchestrated workflow for FeatherBase's Indian bird species data
  and image pipeline. Activate whenever the user asks what batch is next, asks
  to generate, enrich, verify, or import Indian bird species batches, or asks to
  collect and compress bird images.
---

# FeatherBase Indian Bird Data & Image Pipeline

This skill orchestrates the two-agent species generation/verification pipeline and conditional image collection while keeping full state across sessions via:
- **Master catalog & image inventory**: [`DataCollector/india_birds_master.csv`](../../../DataCollector/india_birds_master.csv)
- **Progress ledger**: [`DataCollector/PIPELINE_LEDGER.md`](../../../DataCollector/PIPELINE_LEDGER.md)
- **Verification audit CSV**: [`DataCollector/verification_log.csv`](../../../DataCollector/verification_log.csv)
- **Wikipedia Markdown archive**: `DataCollector/wiki_archive/<serial4>-<genus_species>.md`
- **Architecture & schema reference**: [`docs/DATA_PIPELINE_WORKFLOW.md`](../../../docs/DATA_PIPELINE_WORKFLOW.md)

## Golden Operational Rules

1. **Always inspect state and wait for user approval before running a batch**:
   - Run `pnpm pipeline:status --serials "1-10"` (when the user names a specific range), `pnpm pipeline:status --batch-size 12` (for new species `#606+`), `pnpm pipeline:status --track enrich --batch-size 10` (for v1→v2 `#11–400`, `#501–600`), or `pnpm pipeline:status --track reverify-legacy --batch-size 10` (to upgrade older `legacy-v2-2026.04` records to `fb-pipeline-v3.0`).
   - Check `pipelineSignature` (`fb-pipeline-v3.0` means verified by our two-agent workflow; `legacy-v2-2026.04` / `legacy-v1-2024` means pre-pipeline data) and `imageStatus` (`complete`, `no_images_available`, or `pending`).
   - Show the user `serialsNeedingTextPipeline` and `serialsNeedingImages` and **ask for confirmation** before executing.
2. **Never overwrite existing species due to Wikipedia serial drift**:
   - Catalog `serial_number`s `1`–`600` are locked to existing MongoDB records. Always match by `scientificName` / `ebird_slug` (`speciesCode`), never by raw Wikipedia table row index (`wiki_list_index`).
3. **Never scrape images when `imageStatus` is `complete` or `no_images_available`**:
   - `birdImages` already holds 2,417 compressed JPEGs (`607` species = `complete`), and extinct/historical species with zero live photos on eBird (e.g., Pink-headed Duck `#33`, Manipur Bush Quail `#64`, Himalayan Quail `#65`) carry `no_images_available`. Only pass `serialsNeedingImages` (`imageStatus === 'pending'`) to `birdsImgCollector` (which also enforces this skip check in code).
4. **Never store or log MongoDB connection strings**:
   - Database scripts read `MONGO_DB` from `.env` (`MONGO_URI` in `birdsImgCollector`). Never print, copy, or commit credentials.

---

## Step-by-Step Execution Procedure (After User Confirms Batch)

### Phase 1 — Archive Clean Wikipedia Reference Markdown (0 LLM Tokens)

```sh
pnpm pipeline:archive-wiki "601-612"
```

Verify every species produced a clean `.md` file in `DataCollector/wiki_archive/` with `References`, `Cited texts`, `External links`, and `<gallery>` stripped.

### Phase 2 — Run Two-Agent Schema-Locked Workflow (`run_workflow`)

Invoke `run_workflow` with [`scripts/run_species_batch.py`](./scripts/run_species_batch.py):

```json
{
  "ScriptPath": "/Users/sagnikbetal/Desktop/myProjects/featherBase/.agents/skills/bird-data-pipeline/scripts/run_species_batch.py",
  "Description": "Draft and ornithology-verify bird species batch",
  "Args": {
    "serials": [606, 607, 608, 609, 610, 611, 612, 613, 614, 615],
    "output_batch_file": "data/birdsV2/62.json",
    "draft_model": "flash",
    "verifier_model": "pro"
  }
}
```

- **Coordinator (Chat Session Model)**: Works cleanly on **Gemini 4 Hydrogen** or **Gemini 4 Neon** (Carbon is unnecessary for routine batches because sub-models are pinned explicitly in `Args`).
- **Agent 1 (`draft_model="flash"` / Gemini 4 Hydrogen)** drafts records **in parallel** (`parallel()`, `parallel_draft: true` default) from the archived Wikipedia Markdown + locked `ebird.csv` taxonomy. Each species runs in its own isolated context to prevent drift.
- **Agent 2 (`verifier_model="pro"` / Gemini 4 Neon)** audits India-specific rarity, seasonality, hotspots, IUCN status, confusion species, and deterministic size buckets, returning **patch-only** JSON (`{ Serial_Number, status, corrections_count, notes, patch }`) that Python merges onto Agent 1 drafts before stamping `Verification`.
- **Hard Schema Enforcement**: Both agents return through `finish` validated against strict JSON Schemas (`additionalProperties: false`, closed enums) so neither agent can invent enum values or extra fields.
- **Reusable Prompts**: See [`DataCollector/PIPELINE_PROMPTS.md`](../../../DataCollector/PIPELINE_PROMPTS.md) for optimized batch-run prompt templates.

### Phase 3 — Deterministic Joi Validation & Drift-Safe Upsert

1. **Offline dry-run gate (mandatory)**:
   ```sh
   node src/scripts/upsert-birds-v2.js "61" --dry-run
   ```
2. **Record verification CSV & update master status**:
   ```sh
   node src/scripts/record-batch-verification.js "data/birdsV2/61.json"
   ```
3. **Database upsert & eBird verification** *(only when user authorizes live DB write and `.env` `MONGO_DB` is configured)*:
   ```sh
   pnpm upsert-birds-v2 "61"
   pnpm verify-birds "601-612"
   ```
4. Update [`DataCollector/PIPELINE_LEDGER.md`](../../../DataCollector/PIPELINE_LEDGER.md) **and** [`docs/pipeline-explainer.html`](../../../docs/pipeline-explainer.html) (`BATCH_RUN_COSTS` + progress counts) with batch completion, **exact token usage (`input`, `cache_read`, `output`, `total`)**, **estimated API-equivalent cost** (`input × $1.875/1M + cache_read × $0.469/1M + output × $9.375/1M` for the 75/25 Hydrogen + Neon blend), and any `needs_review` flags.

### Mandatory Post-Batch Wrap-Up Checklist

Every time a batch finishes, complete all of the following without waiting to be reminded:
1. Keep batches at **10 species** each on aligned boundaries (e.g. `701–750`, not `700–750`).
2. Skip image scraping whenever `imageStatus` is `complete` or `no_images_available`. If `serialsNeedingImages` is non-empty (e.g. `#611+`), **always prompt the user** with `pnpm pipeline:collect-images "<serials>"` to run in their terminal (and remind them to push `birdImages` first so GitHub Pages CDN serves the JPEGs immediately).
3. Flag any `unverified_needs_taxonomic_review` rows in `india_birds_master.csv` before drafting them (stop or skip those serials until resolved). Whenever a taxonomic/naming discrepancy occurs, **use Google / web search** to verify the exact taxon and current name for the **Indian subcontinent variant** (cross-checking eBird/Clements, IOC World Bird List, and India Checklist splits/synonyms) before updating `india_birds_master.csv` and drafting.
4. Record tokens (`input`, `cache_read`, `output`, `total`) and estimated API-equivalent cost in **both** `DataCollector/PIPELINE_LEDGER.md` and `docs/pipeline-explainer.html` (`BATCH_RUN_COSTS` + progress counts).
5. Re-sync the local MongoDB snapshot (`pnpm db:sync-local`) after any DB write (strictly after `upsert-birds-v2` and `verify-birds` finish).
6. With user authorization to push, stage and commit only the relevant pipeline files (`data/birdsV2/*.json`, `DataCollector/PIPELINE_LEDGER.md`, `DataCollector/verification_log.csv`, `DataCollector/india_birds_master.csv`, `DataCollector/wiki_archive/*.md`, `docs/pipeline-explainer.html`, and any updated skill/doc files) and push to the remote. Never commit `.env` or `data/local-dump/*`.

### Phase 4 — Conditional Image Collection & Compression (`imageStatus === 'pending'` Only)

Delegate to the dedicated [`collect-bird-images` skill](../collect-bird-images/SKILL.md) and its single-command runner [`collect-and-compress.sh`](../collect-bird-images/scripts/collect-and-compress.sh):

```sh
# 1. Pre-flight check (0 network/PoW calls; auto-skips complete & extinct species)
pnpm pipeline:collect-images "601-610" --dry-run

# 2. Full Docker scrape -> native macOS imagebench-cli compress -> CSV & local DB sync
pnpm pipeline:collect-images "601-610"
```

> **Operational Policy Note:** `ebird.org/species/*` gates sessions behind an Anubis Proof-of-Work anti-bot challenge (`#anubis_challenge`). Agents bound by anti-bot / PoW tool policies must run `--dry-run`, give the user `pnpm pipeline:collect-images "<serials>"` to run in their terminal (or via another local CLI agent), and then update `DataCollector/PIPELINE_LEDGER.md` and `docs/pipeline-explainer.html` once complete.

---

## Pipeline Dashboard Map (`docs/pipeline-explainer.html` + `docs/pipeline/`)

The dashboard is split into a slim HTML shell (`docs/pipeline-explainer.html`, served at `/pipeline` via `src/middlewares/localPipelineDoc.js`, `404` on Netlify/production) plus modular zero-build assets in `docs/pipeline/`:

| File / Panel | Data Source / Anchor | Update After Each Batch? |
| --- | --- | --- |
| **`docs/pipeline/data.js`** | `CATALOG_STATE`, `BATCH_RUN_COSTS`, `STAGE_DATA`, `SKILL_BLUEPRINTS`, `SCRIPT_CATALOG`, `PLUMAGE_HEX_MAP` | **Yes — every batch** (`CATALOG_STATE` + `BATCH_RUN_COSTS`) |
| **`docs/pipeline-explainer.html`** (`panel-progress`, `panel-cost`) | Slim HTML shell + KPI ring text + static pre-JS fallback values | Update KPI ring numbers when milestones complete |
| **`docs/pipeline/pipeline.css`** | Single unified stylesheet (all 7 panels + cladogram) | Only for styling changes |
| **`docs/pipeline/app.js`** & **`init.js`** | Theme switcher, tabs, tooltips, copy helper, bootstrap | Rarely |
| **`docs/pipeline/progress.js`** | 140-batch catalog matrix & drawer (reads `CATALOG_STATE`) | Auto-follows `CATALOG_STATE` |
| **`docs/pipeline/flow.js`** & **`scripts.js`** | Stage inspector & AI skill/CLI catalog views | Only if stages/scripts change |
| **`docs/pipeline/cost.js`** | Simulator & recorded batch table (reads `CATALOG_STATE` & `BATCH_RUN_COSTS`) | Auto-follows `data.js` |
| **`docs/pipeline/taxonomy.js`** | Live `/pipeline/api/wiki-archive` + `/pipeline/api/catalog-summary` | **Auto-updates** after archiving/syncing |

> **Docker live-reload rule:** `docker-compose.yml` bind-mounts `docs/pipeline-explainer.html`, `docs/pipeline/`, `DataCollector/wiki_archive/`, `data/local-dump/latest/`, and `data/taxonomy_glossary.json` read-only — edits to those appear on refresh immediately. Changes to `src/middlewares/localPipelineDoc.js` or `web/` require `docker compose up --build -d app`.
> **Keep this map in sync:** Whenever you add, remove, reorder, or restructure a tab/section or anchor in `docs/pipeline-explainer.html`, update the table above in the same commit.
> **Incremental asset rule (`#651–1394`):** Do **not** rework existing entries in `web/src/utils/plumageColors.ts` (29 colors) or `web/src/utils/dietIcons.ts` (387 unique diet strings across 20 safelisted `i-ph-*` icons in `web/uno.config.ts`). Only diff and append newly introduced values; keep `web/tests/dietIcons.test.ts` green.
