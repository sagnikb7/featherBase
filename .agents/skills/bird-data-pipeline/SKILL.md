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
   - `birdImages` already holds 2,377 compressed JPEGs (`597` species = `complete`), and extinct/historical species with zero live photos on eBird (e.g., Pink-headed Duck `#33`, Manipur Bush Quail `#64`, Himalayan Quail `#65`) carry `no_images_available`. Only pass `serialsNeedingImages` (`imageStatus === 'pending'`) to `birdsImgCollector` (which also enforces this skip check in code).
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
- **Agent 1 (`draft_model="flash"` / Gemini 4 Hydrogen)** drafts records serially from the archived Wikipedia Markdown + locked `ebird.csv` taxonomy.
- **Agent 2 (`verifier_model="pro"` / Gemini 4 Neon)** audits India-specific rarity, seasonality, hotspots, IUCN status, confusion species, and deterministic size buckets.
- **Hard Schema Enforcement**: Both agents return through `finish` validated against a strict JSON Schema (`additionalProperties: false`, closed enums) so neither agent can invent enum values or extra fields.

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
1. Keep batches at **10 species** each (avoid leaving partial half-batches).
2. Skip image scraping whenever `imageStatus` is `complete` or `no_images_available`.
3. Record tokens (`input`, `cache_read`, `output`, `total`) and estimated API-equivalent cost in **both** `DataCollector/PIPELINE_LEDGER.md` and `docs/pipeline-explainer.html` (`BATCH_RUN_COSTS` + progress counts).
4. Re-sync the local MongoDB snapshot (`pnpm db:sync-local`) after any DB write.
5. With user authorization to push, stage and commit only the relevant pipeline files (`data/birdsV2/*.json`, `DataCollector/PIPELINE_LEDGER.md`, `DataCollector/verification_log.csv`, `DataCollector/india_birds_master.csv`, `DataCollector/wiki_archive/*.md`, `docs/pipeline-explainer.html`, and any updated skill/doc files) and push to the remote. Never commit `.env` or `data/local-dump/*`.

### Phase 4 — Conditional Image Collection & Compression (`imageStatus === 'pending'` Only)

Filter the batch to serials where `image_status === 'pending'` (`has_images=false` and not `no_images_available`) in `DataCollector/india_birds_master.csv`.

> **Operational Policy Note:** `ebird.org/species/*` gates sessions behind an Anubis Proof-of-Work anti-bot challenge (`#anubis_challenge`). Never execute `birdsImgCollector` from agent tools to solve or wait out the PoW gate — give the user the Docker + `imagebench-cli` command block below to run in their terminal, then verify outputs and update the ledger/HTML report once they confirm completion.

**Why Hybrid Docker + Native macOS is preferred:**
- **Step B1 (`birdsImgCollector` in Docker)**: Pins `node:22-bookworm-slim` + Debian `/usr/bin/chromium` + `puppeteer@26.3.0` (avoiding host Node 26 / Chrome drift). Bind-mounting `-v "$PWD/images:/app/images"` streams raw JPEGs straight onto macOS (no `docker cp` needed), and mounting `../birdImages/.../optimised_birds` read-only at `/birdImages/assets/images/optimised_birds:ro` preserves the secondary file-existence skip check inside the container.
- **Step B2 (`imagebench-cli` native on macOS)**: Runs the native `arm64` macOS `mozjpeg 4.1.5` + `exiftool 13.25` binary directly against the bind-mounted `birdsImgCollector/images` directory into `birdImages`, preserving exact filenames recorded in MongoDB `meta.images`, followed by `rm -f .../images/*.jpg` cleanup.

1. Collect images & store `ebirdSlug` + `meta.images` in MongoDB (user runs in terminal):
   ```sh
   cd /Users/sagnikbetal/Desktop/myProjects/birdsImgCollector && mkdir -p images
   docker build -t birds-img-collector:local .
   docker run --rm --env-file .env \
     --add-host=host.docker.internal:host-gateway \
     -v "$PWD/images:/app/images" \
     -v "/Users/sagnikbetal/Desktop/myProjects/birdImages/assets/images/optimised_birds:/birdImages/assets/images/optimised_birds:ro" \
     birds-img-collector:local 601-610
   ```
2. Compress with native macOS `imagebench-cli` into `birdImages` and clear staging `images/`:
   ```sh
   /Users/sagnikbetal/Desktop/myProjects/imagebench/dist/ImageBench.app/Contents/MacOS/imagebench-cli compress \
     /Users/sagnikbetal/Desktop/myProjects/birdsImgCollector/images \
     --output /Users/sagnikbetal/Desktop/myProjects/birdImages/assets/images/optimised_birds \
     --preset web --metadata remove-all --json
   rm -f /Users/sagnikbetal/Desktop/myProjects/birdsImgCollector/images/*.jpg
   ```
3. Re-run `pnpm pipeline:build-list` and `pnpm db:sync-local`, then update `DataCollector/PIPELINE_LEDGER.md` and `docs/pipeline-explainer.html`.
