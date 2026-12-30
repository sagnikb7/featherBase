# FeatherBase Indian Bird Data & Image Pipeline — Architecture & Runbook

This document defines the end-to-end engineering and ornithological workflow for expanding and enriching the FeatherBase catalog across all ~1,394 Indian bird species.

> **Interactive local dashboard:** Open [`docs/pipeline-explainer.html`](pipeline-explainer.html) locally in a browser for visual task progress gauges, the 140-batch catalog map, interactive stage flowchart, and batch cost simulator (kept in `docs/` only — never published to `web/dist` or Netlify).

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
6. Checks `has_images` in `india_birds_master.csv`: skips any species already in `birdImages` (`597` species), and only runs `birdsImgCollector` → `imagebench-cli compress` → `birdImages` for species missing photos.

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

## 6. Standard Commands Reference

| Operation | Command |
| --- | --- |
| Check progress & propose next batch | `pnpm pipeline:status --batch-size 12` (or `--track enrich` / `--serials "1-10"`) |
| Rebuild/refresh master CSV & image counts | `pnpm pipeline:build-list` |
| Scrape clean Wikipedia Markdown for serials | `pnpm pipeline:archive-wiki "601-612"` |
| Offline Joi + taxonomy batch validation | `pnpm validate-batch "61"` |
| Append batch audit rows to `verification_log.csv` | `node src/scripts/record-batch-verification.js data/birdsV2/61.json` |
| Sync MongoDB (`birds` + `meta`) to local JSON (`data/local-dump/latest/`) | `pnpm db:sync-local` |
| Create timestamped local DB dump (or `--prompt-uri` for hidden 1-time URI) | `pnpm db:dump` / `pnpm db:dump --prompt-uri` |
| Upsert verified batch into MongoDB | `pnpm upsert-birds-v2 "61"` |
| Run eBird taxonomy verification in MongoDB | `pnpm verify-birds "601-612"` |
