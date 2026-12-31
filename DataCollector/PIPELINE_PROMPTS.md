# FeatherBase Pipeline Prompts

Reusable, optimized prompts for running the FeatherBase Indian bird data pipeline (`run_species_batch.py`).

## Smart Generic Prompt (Works for Any Range — Enrichment or New Species)

Just replace `<RANGE>` (e.g., `201-250`, `251-300`, `700-750`, or `701-750`):

> Run the bird data pipeline for species **<RANGE>**.
> - Start with `node src/scripts/pipeline-status.js --serials "<RANGE>"` as a smart pre-flight check:
>   - Stop immediately if the range is invalid (reversed like `700-200`, non-numeric, or out of bounds `1–1394`).
>   - If `preflight.warnings` reports a partial/misaligned batch (e.g., `700-750`), tell me and proceed using `preflight.suggestedAlignedRanges.trimToFullBatches` (or ask if I prefer `expandToFullBatches`).
>   - Skip any species already in `serialsAlreadyV3Verified` and skip/flag any `preflight.taxonomicFlags` (`unverified_needs_taxonomic_review`).
> - Archive Wikipedia Markdown once for the final serial range, then run the 10-species batches from `preflight.batchPlan` (parallel Pass 1 drafters + patch-only Pass 2 verifier via `run_species_batch.py`, 2 batches at a time to balance speed and prompt-cache reuse).
> - Skip image scraping for species with `imageStatus` `complete` or `no_images_available`. If `preflight.imageHandOffCommand` is non-null, print that exact command for me to run in my terminal (and remind me to push `birdImages` first).
> - Once text batches finish, run sequentially: Joi dry-run validation → `record-batch-verification` → `upsert-birds-v2` to Atlas → `verify-birds` → single `sync-db-local`.
> - Update `DataCollector/PIPELINE_LEDGER.md` and `docs/pipeline-explainer.html` with exact token counts (`input`, `cache_read`, `output`, `total`), estimated API-equivalent costs, and progress counts.
> - Do **not** commit/push until I confirm.

---

## How Our Current Pipeline Is Optimized
- **Smart Preflight Gate (`pipeline-status.js`)**: Rejects reversed/invalid/out-of-bounds ranges (`700-200`, `1400-1500`, `abc`), warns on partial 10-species batch boundaries (e.g., `700-750` → suggests `701-750` or `691-750`), surfaces `taxonomicFlags`, and prints the exact `imageHandOffCommand` when photos are pending.
- **Parallel Pass 1 (`parallel()`)**: All 10 isolated Hydrogen (`flash`) drafters run concurrently instead of serially (~3–4× faster per batch with zero context drift).
- **Patch-Only Pass 2**: Neon (`pro`) returns only `{ Serial_Number, status, corrections_count, notes, patch }` instead of echoing all 10 full JSON records. Python merges non-empty patches onto drafts and stamps `Verification` automatically (~25–40% fewer output tokens and faster Pass 2).
- **Ordered DB Sync**: Run `upsert-birds-v2` → `verify-birds` → `sync-db-local` **once** sequentially at the end to avoid redundant local MongoDB syncs.

---

## New Species (`#611+`) Gotchas & Image Hand-Off

The text pipeline works identically for brand-new species with zero existing MongoDB data (`upsert-birds-v2.js` creates new records). Watch for these three things:
1. **Use aligned 10-species boundaries**: e.g., `701–750` (Batches `71–75`), not `700–750`.
2. **Images are `pending` for `#611+`**: The agent **must prompt you** with the exact command to run in your terminal (eBird uses an Anubis PoW gate):
   ```sh
   pnpm pipeline:collect-images "<serials>" --dry-run
   pnpm pipeline:collect-images "<serials>"
   ```
   Push `birdImages` **first** so GitHub Pages CDN publishes the JPEGs before `meta` links are served.
3. **Taxonomic review flags**: Before drafting any range containing `#667`, `#785`, `#811`, `#837`, `#925`, `#927`, `#942`, or `#963`, resolve or skip the flagged scientific names listed in `DataCollector/PIPELINE_LEDGER.md` Section 4.
