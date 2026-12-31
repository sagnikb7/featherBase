# FeatherBase Indian Bird Data & Image Pipeline — Architecture & Runbook

This document defines the end-to-end engineering and ornithological workflow for expanding and enriching the FeatherBase catalog across all ~1,394 Indian bird species.

> **Interactive localhost dashboard:** Start the dev server (`pnpm dev` or `pnpm dev:FE`) and open **`http://localhost:8418/pipeline`** (or `http://localhost:8888/pipeline`, or [`docs/pipeline-explainer.html`](pipeline-explainer.html) directly) for visual task progress gauges, the 140-batch catalog map, interactive stage flowchart, **the "AI skills & CLI scripts" visual blueprint explorer**, and batch cost simulator. Enforced strictly on loopback (`localhost` / `127.0.0.1` / `::1`) — returns `404` on all non-localhost domains and in `production` / Netlify builds.

---

## 1. Architecture: Workspace Skill + Deterministic Scripts + Two-Agent Schema-Locked Workflow

Rather than pasting ad-hoc prompts manually, the pipeline is built as an **AI-orchestrated Workspace Skill** ([`.agents/skills/bird-data-pipeline/SKILL.md`](../.agents/skills/bird-data-pipeline/SKILL.md)) paired with deterministic Node.js CLI scripts and an executable `run_workflow` script ([`run_species_batch.py`](../.agents/skills/bird-data-pipeline/scripts/run_species_batch.py)).

```mermaid
flowchart TD
    U["User: 'What is next?' or 'Run next batch'"] --> S["Skill: bird-data-pipeline"]
    S --> P0["pipeline-status.js reads india_birds_master.csv + PIPELINE_LEDGER.md"]
    P0 --> Gate{"Human Confirmation Gate"}
    Gate -->|"Approved"| P1["archive-wikipedia.js scrapes clean Markdown (0 LLM tokens)"]
    P1 --> P2["run_species_batch.py: Agent 1 (Hydrogen/flash, serial) -> Agent 2 (Neon/pro Ornithologist)"]
    P2 --> P3["birdBatchSchema.js + upsert-birds-v2.js (drift-safe match by scientificName/ebirdSlug)"]
    P3 --> P4["record-batch-verification.js updates verification_log.csv + PIPELINE_LEDGER.md"]
    P4 --> ImgGate{"has_images == false?"}
    ImgGate -->|"Yes"| P5["birdsImgCollector (saves ebirdSlug + meta.images) -> imagebench-cli -> birdImages"]
    ImgGate -->|"No (already in birdImages)"| Done["Batch Complete"]
    P5 --> Done
```

### Why This Hybrid Design?
- **Persistent Context Across Chats**: State lives in [`DataCollector/india_birds_master.csv`](../DataCollector/india_birds_master.csv), [`DataCollector/PIPELINE_LEDGER.md`](../DataCollector/PIPELINE_LEDGER.md), and [`DataCollector/verification_log.csv`](../DataCollector/verification_log.csv), so any new agent session immediately knows what was scraped, verified, and imaged.
- **Zero Unapproved Execution**: The skill always proposes the next 10–15 species batch and waits for explicit user confirmation before spending tokens or writing to MongoDB.
- **Hard Schema & Provenance Signature**: Every record verified by this workflow is stamped with `pipelineVersion: "fb-pipeline-v3.0"` in MongoDB (`birds.pipelineVersion` and `birds.verification.ornithology.pipelineVersion`), `verification_log.csv`, and `india_birds_master.csv` (`pipeline_signature`), distinguishing it from earlier `legacy-v2-2026.04` and `legacy-v1-2024` records.

---

## 2. How to Operate the Pipeline Day-to-Day

### Step 0 — Pick Your Chat Model in the UI
- Select **Gemini 4 Hydrogen** (lowest quota burn) or **Gemini 4 Neon** in your Antigravity model selector.
- You do **not** need to select Carbon for routine runs: [`run_species_batch.py`](../.agents/skills/bird-data-pipeline/scripts/run_species_batch.py) explicitly pins **Agent 1** to `draft_model="flash"` (**Hydrogen**) and **Agent 2** to `verifier_model="pro"` (**Neon** / Pro), independent of your chat dropdown.

### Step 1 — Ask What Is Next (Read-Only)
In any new chat inside `featherBase`, type one of:
- *"What is next in the bird data pipeline?"* (proposes the next 10–15 **new** species `#606+`)
- *"What is next for v2 enrichment?"* (proposes the next 10 **v1→v2** species from `#11–400` or `#501–600`)
- *"Run bird batch 2 (`#11–20`)"* (targets a specific batch)

The [`bird-data-pipeline` skill](../.agents/skills/bird-data-pipeline/SKILL.md) activates automatically, runs `pnpm pipeline:status`, reads [`DataCollector/PIPELINE_LEDGER.md`](../DataCollector/PIPELINE_LEDGER.md), and shows you the exact species list and image status — **then pauses for your confirmation**.

### Step 2 — Confirm & Let It Run Automatically
Reply *"Go ahead"* (or *"Go ahead and upsert to MongoDB"* if `.env` `MONGO_DB` is set). The agent automatically:
1. Scrapes clean Wikipedia Markdown into `DataCollector/wiki_archive/` (`pnpm pipeline:archive-wiki`, 0 LLM tokens).
2. Runs `run_species_batch.py` (`Agent 1` serial draft on `flash` → `Agent 2` ornithology verification on `pro`, both locked to `BIRD_OBJECT_SCHEMA`).
3. Runs `pnpm validate-batch` (deterministic Joi enum/range gate).
4. Logs audit rows (models, date, corrections, notes) to [`DataCollector/verification_log.csv`](../DataCollector/verification_log.csv) and updates [`DataCollector/PIPELINE_LEDGER.md`](../DataCollector/PIPELINE_LEDGER.md).
5. When authorized for DB write: runs `pnpm upsert-birds-v2` (taxon-matched, drift-safe) and `pnpm verify-birds`.
6. Checks `has_images` in `india_birds_master.csv`: skips any species already in `birdImages` (`607` species), and only runs `birdsImgCollector` (recommended via Docker with host bind-mounts) → native macOS `imagebench-cli compress` → `birdImages` for species missing photos.

---

## 3. Model Selection & Cost-Accuracy Rationale

Because `archive-wikipedia.js` strips citations/galleries/folklore into compact 1–5 KB Markdown per species and `build-species-list.js` pre-resolves `Order`, `Family`, `Common_grouping`, and `ebird_slug` offline from `ebird.csv`, we avoid burning frontier thinking tokens on rote extraction:

| Pipeline Role | Recommended Model (Antigravity / API) | `run_workflow` Tier | Why It Is the Optimal Fit |
| --- | --- | --- | --- |
| **Coordinator (Your Chat Dropdown)** | **Gemini 4 Hydrogen** (or **Neon**) | Main chat session | Only runs lightweight status scripts, asks for your confirmation, and invokes `run_workflow`. |
| **Agent 1 — Grounded Draft Generator** | **Gemini 4 Hydrogen** (`Low`/`Medium` thinking) | `draft_model="flash"` *(pinned)* | Processes 1 species per turn serially with inline Wikipedia Markdown + locked eBird taxonomy. Delivers near-100% JSON schema adherence and crisp field-guide prose at ~62% lower cost than Carbon ($1.50/$7.50 vs $4/$20 per 1M tokens, plus 95% cached-prefix discount on the Master Prompt). |
| **Agent 2 — Ornithologist Verifier** | **Gemini 4 Neon** (`Medium`/`High` thinking) | `verifier_model="pro"` *(pinned)* | Strong South Asian ornithology recall (Indian hotspots, `(V)` vagrant rarity vs global abundance, recent IUCN changes, Grimmett confusion species, stub completion) at ~25% lower cost than Carbon. |
| **Escalation Only (<5% of species)** | **Gemini 4 Carbon** (`High` thinking) | Manual review on `needs_review` | Reserved strictly for flagged cryptic splits (*Anarhynchus*, *Phylloscopus*, *Curruca*) where IOC and eBird diverge. |

---

## 4. Handling Serial Number Drift & Protecting Existing Data

Live Wikipedia (`List_of_birds_of_India`, 1,389 rows) has shifted by **1,205 row positions** since March 2024 (for example, *Barnacle goose* was inserted at row 4 on Wikipedia, shifting *Bar-headed goose* from `#4` in MongoDB to row `#5` on Wikipedia).

To guarantee zero overwrites or broken `/bird/:serial` URLs:
1. **Immutable Existing Serials (`#1`–`#600`)**: [`build-species-list.js`](../src/scripts/build-species-list.js) locks `serial_number` `1`–`600` to existing records via 3-way taxonomic matching (`scientificName`, `ebird.csv` `speciesCode`, and normalized common name), recording Wikipedia's shifted row separately in `wiki_list_index`. New species receive `601`–`1394`.
2. **Taxon-First Upsert (`upsert-birds-v2.js`)**: Matches existing MongoDB records strictly by `scientificName` or `speciesCode`. If a target `serialNumber` is occupied by a *different* species, `upsert-birds-v2.js` logs `serial_conflict_skipped` and **refuses to overwrite**.

---

## 5. MongoDB Verification & Image Delivery Architecture

### MongoDB `birds` & `meta` Schemas
- **`birds` ([`src/models/birdBasicModel.js`](../src/models/birdBasicModel.js))**:
  - Stores structured field-guide data plus `speciesCode` and `ebirdSlug` (e.g. `"fuwduc"`).
  - `verification` stores independent dot-notation sub-documents so taxonomy checks and LLM ornithology audits never clobber each other:
    ```json
    {
      "scientificName": { "verified": true, "date": "2026-12-30", "source": "eBird" },
      "order":          { "verified": true, "date": "2026-12-30", "source": "eBird" },
      "family":         { "verified": true, "date": "2026-12-30", "source": "eBird" },
      "commonGroup":    { "verified": true, "date": "2026-12-30", "source": "eBird" },
      "ornithology": {
        "pipelineVersion": "fb-pipeline-v3.0",
        "verified": true,
        "status": "verified",
        "date": "2026-12-30",
        "source": "Wikipedia+eBird",
        "draftModel": "Gemini 4 Hydrogen (flash)",
        "verifierModel": "Gemini 4 Neon (pro)",
        "correctionsCount": 1,
        "notes": "Set Rarity=5 for Indian vagrant status"
      }
    }
    ```
- **`meta` ([`src/models/metaModel.js`](../src/models/metaModel.js))**:
  - Keyed by `serialNumber`, storing `ebirdSlug`, `imageStatus` (`"complete"` | `"no_images_available"` | `"pending"`), `imageStatusReason`, and `images: [{ file, url, tags }]`. Extinct or unphotographed taxa with zero photos on eBird (e.g., Pink-headed Duck `#33`, Manipur Bush Quail `#64`, Himalayan Quail `#65`) are recorded as `imageStatus: "no_images_available"` so future runs skip them in `0ms` without retrying or timing out.

### How Images Are Stored & Served (`VITE_IMG_DELIVERY_MODE` + GitHub Pages)
1. **GitHub Pages CDN (`birdImages` → `sagnikb7/featherbase-images`)**:
   - Compressed JPEGs live in `birdImages/assets/images/optimised_birds/<file>.jpg` and are served publicly via GitHub Pages at `https://sagnikb7.github.io/featherbase-images/assets/images/optimised_birds/<file>.jpg` (`CONSTANTS.cdn.IMAGES_BASE` in [`src/constants/common.js`](../src/constants/common.js)).
2. **API Join ([`src/services/birdService.js`](../src/services/birdService.js))**:
   - `getBirdById` joins `birds` and `meta` by `serialNumber`, returning `meta: { ebirdSlug, images: [{ file, cdn, tags }] }`.
   - `GET /v1.0/birds/image-proxy?url=...` ([`src/utils/catalogImage.js`](../src/utils/catalogImage.js)) proxies only HTTPS URLs inside `IMAGES_BASE` with same-origin headers so HTML5 Canvas can render shareable trading cards without CORS tainting.
3. **Frontend `VITE_IMG_DELIVERY_MODE` ([`web/src/composables/birdImageUrl.ts`](../web/src/composables/birdImageUrl.ts))**:
   - `online` *(default in production)*: `<BirdImage>` loads `image.cdn` directly from `sagnikb7.github.io`.
   - `offline` *(local dev without internet)*: `<BirdImage>` requests `/images/birds/${image.file}`, which Vite ([`web/vite.config.ts`](../web/vite.config.ts)) proxies to Express static files in `featherBase/public/images/birds/`.

---

## 6. Image Collection Runtime: Docker vs Native Host (`birdsImgCollector` → `imagebench-cli`)

Image collection and optimization span two tools with different OS requirements, making a **Hybrid Docker + Native macOS** split the cleanest and most reliable setup:

| Dimension | Docker (`docker compose run` / `docker run`) — **Recommended for Step B1** | Native Host (`pnpm start`) |
| --- | --- | --- |
| **Node & Browser Determinism** | Pins `node:22-bookworm-slim`, `pnpm@12.6.0`, `puppeteer@26.3.0`, and Debian `/usr/bin/chromium` (`PUPPETEER_NO_SANDBOX=1`). Immune to host Node upgrades (e.g. Node 26) or macOS Chrome auto-updates. | Depends on host Node (`>=22.12`, can break CJS/Puppeteer internals on bleeding-edge Node 26) and a ~300 MB local Puppeteer Chrome cache. |
| **File Download & Staging (`images/`)** | Bind-mounting `-v "$PWD/images:/app/images"` streams JPEGs directly onto the macOS filesystem in real time. **No `docker cp` or manual file moving out of the container is needed** (keep `./images` pre-created on macOS so VirtioFS maps container `node` UID writes to your host user). | Writes directly to `./images`. |
| **`birdImages` Skip-Check Visibility** | `src/config.js` resolves `OPTIMISED_BIRDS_DIR` to `../birdImages/assets/images/optimised_birds` (`/birdImages/assets/images/optimised_birds` inside `/app`). Mount `-v "$(cd ../birdImages/assets/images/optimised_birds && pwd):/birdImages/assets/images/optimised_birds:ro"` alongside `./images:/app/images` so `loadOptimisedSpeciesSet()` sees existing CDN JPEGs inside Docker too (complementing the MongoDB `meta` skip check). | Resolves `../birdImages/assets/images/optimised_birds` natively on disk. |
| **MongoDB Connectivity** | Works unchanged with MongoDB Atlas (`mongodb+srv://...` in `.env`). Only a host-local `mongod` requires changing `localhost:27017` to `host.docker.internal:27017`. | Connects directly to Atlas or `localhost:27017`. |
| **Compression (`imagebench-cli`)** | **Do NOT containerize Step B2**: `imagebench-cli` is a native `arm64` macOS Swift binary bundling macOS `mozjpeg 4.1.5` and `exiftool 13.25`. Run it natively on macOS against the bind-mounted `birdsImgCollector/images` folder. | Same native macOS execution. |

### Recommended Single-Command Runner (`collect-bird-images` Skill)

All 5 steps below (pending-status filter, Docker build & bind-mounted scrape, native macOS `imagebench-cli` compression with 1:1 filename verification, staging cleanup, and `india_birds_master.csv` + local DB sync) are wrapped in [`.agents/skills/collect-bird-images/scripts/collect-and-compress.sh`](../.agents/skills/collect-bird-images/scripts/collect-and-compress.sh):

```sh
# Dry-run pre-flight check
pnpm pipeline:collect-images "601-610" --dry-run

# Full execution (run in your terminal or via a local CLI agent)
pnpm pipeline:collect-images "601-610"
```

### Underlying Step-by-Step Commands (What `pipeline:collect-images` Runs)

> **Note on eBird's Anubis PoW Gate:** Because `ebird.org/species/*` gates sessions behind an Anubis Proof-of-Work challenge (`#anubis_challenge`), agents with anti-bot tool restrictions will prepare `--dry-run` and hand off `pnpm pipeline:collect-images "<serials>"` rather than running the PoW browser directly.

```sh
# 1. Build image once (or after birdsImgCollector code changes)
cd /Users/sagnikbetal/Desktop/myProjects/birdsImgCollector
mkdir -p images
docker build -t birds-img-collector:local .

# 2. Scrape pending serials in Docker (note: use `pnpm pipeline:collect-images "601-610"` instead of
# raw `docker run --env-file .env`, because Docker CLI `--env-file` does NOT strip quotes around MONGO_URI!)
node --input-type=module --env-file=.env -e '
  import { spawnSync } from "node:child_process";
  const r = spawnSync("docker", [
    "run", "--rm", "-e", "MONGO_URI", "-e", "DB_NAME",
    "--add-host=host.docker.internal:host-gateway",
    "-v", `${process.cwd()}/images:/app/images`,
    "-v", "/Users/sagnikbetal/Desktop/myProjects/birdImages/assets/images/optimised_birds:/birdImages/assets/images/optimised_birds:ro",
    "birds-img-collector:local", "601-610"
  ], { stdio: "inherit" });
  process.exit(r.status ?? 1);
'

# 3. Compress staged JPEGs on macOS into birdImages (preserves exact filenames stored in MongoDB meta)
IMAGEBENCH_CLI="/Users/sagnikbetal/Desktop/myProjects/imagebench/dist/ImageBench.app/Contents/MacOS/imagebench-cli"
"$IMAGEBENCH_CLI" compress \
  /Users/sagnikbetal/Desktop/myProjects/birdsImgCollector/images \
  --output /Users/sagnikbetal/Desktop/myProjects/birdImages/assets/images/optimised_birds \
  --preset web \
  --metadata remove-all \
  --json

# 4. Clean staging folder once compressed JPEGs are verified in birdImages
rm -f /Users/sagnikbetal/Desktop/myProjects/birdsImgCollector/images/*.jpg

# 5. Refresh master CSV & local DB snapshot in featherBase
cd /Users/sagnikbetal/Desktop/myProjects/featherBase
pnpm pipeline:build-list
pnpm db:sync-local
```

---

## 7. Complete AI Skills & CLI Scripts Reference

| Entry Point | Type | Source File(s) | LLM Tokens | What It Does |
| --- | --- | --- | --- | --- |
| **`bird-data-pipeline`** | Workspace AI Skill + Python Workflow | [`.agents/skills/bird-data-pipeline/SKILL.md`](../.agents/skills/bird-data-pipeline/SKILL.md) · [`scripts/run_species_batch.py`](../.agents/skills/bird-data-pipeline/scripts/run_species_batch.py) | `~275k / 10 spp` | Runs 10 isolated serial `flash` drafters + 1 `pro` ornithology verifier locked to `BIRD_OBJECT_SCHEMA`, stamping `fb-pipeline-v3.0`. |
| **`collect-bird-images`** (`pnpm pipeline:collect-images "601-610"`) | Workspace AI Skill + Bash Runner | [`.agents/skills/collect-bird-images/SKILL.md`](../.agents/skills/collect-bird-images/SKILL.md) · [`scripts/collect-and-compress.sh`](../.agents/skills/collect-bird-images/scripts/collect-and-compress.sh) | `0` | Pre-filters to `pending` serials (`--dry-run` / `--force`), runs quote-safe Docker Chromium scrape (`-v images` RW + `-v birdImages` RO), compresses on macOS via `imagebench-cli` (`mozjpeg` + EXIF strip), verifies `1:1` filenames before deleting raw JPEGs, refreshes master CSV, and syncs local MongoDB. |
| **`sync-db-local`** (`pnpm db:sync-local` / `pnpm db:dump`) | Workspace AI Skill + Node Script | [`.agents/skills/sync-db-local/SKILL.md`](../.agents/skills/sync-db-local/SKILL.md) · [`src/scripts/sync-db-local.js`](../src/scripts/sync-db-local.js) | `0` | Zero-credential-retention mirror from MongoDB Atlas (`birds` + `meta`) to gitignored `data/local-dump/latest/` (+ `snapshots/` on `--archive`) and local `mongodb://localhost:27017/featherBase`. |
| `pnpm pipeline:status` | Pipeline CLI | [`src/scripts/pipeline-status.js`](../src/scripts/pipeline-status.js) | `0` | Reports v3/v2/v1 progress, `serialsNeedingTextPipeline`, and `serialsNeedingImages` (`--serials "201-210"` or `--track new\|enrich\|reverify-legacy`). |
| `pnpm pipeline:archive-wiki "201-210"` | Pipeline CLI | [`src/scripts/archive-wikipedia.js`](../src/scripts/archive-wikipedia.js) | `0` | Fetches MediaWiki wikitext, expands `{{convert}}`, and strips citations/galleries/folklore into `DataCollector/wiki_archive/*.md`. |
| `pnpm pipeline:build-list` | Pipeline CLI | [`src/scripts/build-species-list.js`](../src/scripts/build-species-list.js) | `0` | Reconciles live `List_of_birds_of_India` (`~1,389` rows) against locked `#1–600` DB serials, `ebird.csv`, `verification_log.csv`, and `birdImages` JPEG counts. |
| `pnpm validate-batch "21"` / `pnpm upsert-birds-v2 "21"` | Pipeline CLI | [`src/scripts/upsert-birds-v2.js`](../src/scripts/upsert-birds-v2.js) · [`src/scripts/birdBatchSchema.js`](../src/scripts/birdBatchSchema.js) | `0` | Offline Joi enum/range gate (`--dry-run`) and taxon-first drift-safe MongoDB upsert (`scientificName` / `speciesCode`). |
| `node src/scripts/record-batch-verification.js data/birdsV2/21.json` | Pipeline CLI | [`src/scripts/record-batch-verification.js`](../src/scripts/record-batch-verification.js) | `0` | Appends model provenance, `fb-pipeline-v3.0` signature, correction counts, and audit notes to `DataCollector/verification_log.csv`. |
| `pnpm verify-birds "201-210"` | Pipeline CLI | [`src/scripts/verify-birds.js`](../src/scripts/verify-birds.js) | `0` | Cross-checks MongoDB `birds` against `DataCollector/ebird.csv` (`speciesCode`, `ebirdSlug`, and taxonomy verification sub-docs). |
