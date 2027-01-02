---
name: collect-bird-images
description: >-
  End-to-end Docker image scraping, native macOS mozjpeg compression, and
  MongoDB/CDN sync workflow for FeatherBase bird species (`birdsImgCollector` ->
  `imagebench-cli` -> `birdImages` -> `featherBase`). Activate whenever the user
  asks to collect, download, scrape, compress, or sync bird species images for a
  serial number or range (e.g. "collect images for 601-610").
---

# Collect, Compress & Sync Bird Species Images

Orchestrates the three-repository image pipeline (`birdsImgCollector` -> `imagebench` -> `birdImages` -> `featherBase`) through a single deterministic helper script: [`scripts/collect-and-compress.sh`](./scripts/collect-and-compress.sh) (`pnpm pipeline:collect-images "<serials>"`).

## Guardrails

1. **Zero Credential Exposure**: Never read, cat, echo, or log `birdsImgCollector/.env` or `featherBase/.env`. Both `docker run --env-file` and `node --env-file-if-exists` load connection strings inside child processes.
2. **Never Re-scrape Complete or Extinct Species**: Always pre-filter via `node src/scripts/pipeline-status.js --serials "<serials>"`. Only serials with `imageStatus === "pending"` (`serialsNeedingImages`) are passed to `birdsImgCollector` (unless the user explicitly requests `--force`).
3. **Filename Integrity (`1:1` with MongoDB `meta.images[].file`)**: `birdsImgCollector` writes `{Genus_species}-{tag}-{timestamp}-{rand4}.jpg` into `birdsImgCollector/images/` and records that exact filename in MongoDB `meta`. `imagebench-cli` compresses into `birdImages/assets/images/optimised_birds/` preserving the exact filename. Never rename files between Steps B1 and B2.
4. **Anti-Bot / Proof-of-Work Boundary**: `ebird.org/species/*` gates sessions behind an Anubis Proof-of-Work anti-bot challenge (`#anubis_challenge`).
   - **If you are an agent bound by strict anti-bot / PoW tool policies**: Run Step 1 (`--dry-run`) to verify pending serials and toolchain readiness, present the single one-liner `pnpm pipeline:collect-images "<serials>"` for the user to run in their terminal, and execute Step 3 automatically once they confirm completion.
   - **If you are the user in a terminal or a local CLI agent authorized by the user without anti-bot tool restrictions**: Run `pnpm pipeline:collect-images "<serials>"` directly, then complete Step 3.

---

## Step-by-Step Procedure

### Step 1 — Pre-Flight Dry-Run & Pending Check

Inspect which serials in the requested range actually need images and verify paths:

```sh
pnpm pipeline:collect-images "601-610" --dry-run
```

- If `serialsNeedingImages` is empty (all already `complete` in `birdImages` or `no_images_available`), report that 0 species need scraping and stop.

### Step 2 — Run Hybrid Docker Scrape + Native macOS Compression

Execute [`scripts/collect-and-compress.sh`](./scripts/collect-and-compress.sh):

```sh
pnpm pipeline:collect-images "601-610"
```

What this script does automatically:
1. Filters `"601-610"` down to only `serialsNeedingImages` (`imageStatus === "pending"`).
2. Builds `birds-img-collector:local` (`node:22-bookworm-slim` + Debian `/usr/bin/chromium` + `puppeteer@26.3.0`) and launches `docker run --rm` via `node --env-file=../birdsImgCollector/.env` forwarding `-e MONGO_URI -e DB_NAME` (strips `.env` quotes that raw `docker run --env-file` preserves literally, while keeping secrets out of CLI arguments):
   - `-v ../birdsImgCollector/images:/app/images` (streams raw JPEGs directly onto macOS disk; no `docker cp` needed)
   - `-v ../birdImages/assets/images/optimised_birds:/birdImages/assets/images/optimised_birds:ro` (enables local file-existence skip check inside the container)
3. Runs native macOS `imagebench-cli compress` (`mozjpeg 4.1.5` `--preset web --metadata remove-all`) from `birdsImgCollector/images` into `birdImages/assets/images/optimised_birds`, verifies every staged JPEG landed in `birdImages`, and removes the staged raw JPEGs from `birdsImgCollector/images/`.
4. Refreshes `DataCollector/india_birds_master.csv` (`node src/scripts/build-species-list.js`) and syncs MongoDB Atlas to both `data/local-dump/latest/` and local MongoDB (`node --env-file-if-exists=.env src/scripts/sync-db-local.js`).
5. Generates tiny WebP list thumbnails (`144px` wide) directly into `../birdImages/assets/images/thumbs/<serialNumber>.webp` via `node src/scripts/generate-thumbs.js --serials "<serials>"` (when `cwebp` is installed). **`featherBase` is a code-only repo and never stores bird photos or thumbnails.**
6. Regenerates `web/src/data/avicommons-lean.json` via `pnpm avicommons:generate` (from `data/avicommons/2026.json` + `data/local-dump/latest/birds.json`) so newly ingested species (e.g. `#801–1000`) immediately resolve on Netlify (`VITE_IMAGE_SOURCE=avicommons`). Inspect any unmatched serials logged by the script.

### Step 3 — Post-Run Verification, Report Update & Git Push

1. **Verify completion**:
   ```sh
   node src/scripts/pipeline-status.js --serials "601-610"
   git -C /Users/sagnikbetal/Desktop/myProjects/birdImages status --short
   ```
   Confirm `serialsNeedingImages` is `[]`, check updated `imagesComplete` and `imagesUnavailableExtinctOrMissingOnSource` counts, and confirm `birdsImgCollector/images/*.jpg` is empty.
2. **Update Ledger & HTML Dashboard**:
   - Update [`DataCollector/PIPELINE_LEDGER.md`](../../../DataCollector/PIPELINE_LEDGER.md) (Section 1 `Species With Optimized Images` + `Species Needing Images`, and the batch's `Images (birdImages)` column in Section 2).
   - Update [`docs/pipeline-explainer.html`](../../../docs/pipeline-explainer.html) (KPI 3 ring gauge `stroke-dasharray` + value, Track B progress segments + counts, and `getBatchInfo` `imgStatus` / `imgColor` for the newly imaged batch range).
3. **Commit & Push (with user approval) — Push `birdImages` First**:
   - **Important timing order**: `birdsImgCollector` writes `meta.images` to live MongoDB immediately during Step 2, whereas GitHub Pages (`sagnikb7.github.io/featherbase-images`) only serves the JPEGs ~60–120s *after* `birdImages` is pushed (and Fastly caches `404`s for `max-age=600`). Push `birdImages` immediately once approved so CDN propagation finishes right away.
   - In `/Users/sagnikbetal/Desktop/myProjects/birdImages`: stage `assets/images/optimised_birds` **and** `assets/images/thumbs`, commit, and push to `origin/main` so GitHub Pages CDN publishes the new photos and thumbnails.
   - In `featherBase`: run `pnpm check && pnpm quality:gate`, then stage `DataCollector/india_birds_master.csv`, `DataCollector/PIPELINE_LEDGER.md`, `docs/pipeline/data.js`, and `web/src/data/avicommons-lean.json` (when updated), commit, and push (never commit bird images or thumbnails here). Also remind to refresh `../birdImages/data/` (`node scripts/build-data.mjs ../featherBase/data/local-dump/latest`) whenever new species records are added.
