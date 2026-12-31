# Bird data playbook

FeatherBase uses model assistance to draft and verify species records. Give each claim the verification status supported by its source and review.

For the automated **v3 two-agent pipeline, Docker + macOS image collection runner, zero-credential local DB mirror, and visual interactive diagrams**, see:
- **Architecture & full CLI reference**: [`docs/DATA_PIPELINE_WORKFLOW.md`](DATA_PIPELINE_WORKFLOW.md)
- **Visual interactive explorer (local browser)**: [`docs/pipeline-explainer.html`](pipeline-explainer.html) *(open the **"AI skills & CLI scripts"** tab for step-by-step SVG blueprints of `collect-bird-images`, `bird-data-pipeline`, `sync-db-local`, and all 11 scripts)*
- **Workspace AI Skills**:
  - [`bird-data-pipeline`](../.agents/skills/bird-data-pipeline/SKILL.md) — Two-agent species generation & verification (`scripts/run_species_batch.py`)
  - [`collect-bird-images`](../.agents/skills/collect-bird-images/SKILL.md) — Docker Chromium eBird scrape + native macOS `mozjpeg` compression (`pnpm pipeline:collect-images "<serials>"`)
  - [`sync-db-local`](../.agents/skills/sync-db-local/SKILL.md) — Zero-credential Atlas → local JSON & local MongoDB sync (`pnpm db:sync-local`)

## Sources and review

1. Collect names and facts from identified sources. Preserve the URL or dataset version and the claim each source supports.
2. Draft and verify records using [the Stage 1 drafter prompt](../DataCollector/prompts/agent1_generate_master.md) and [the Stage 2 ornithology verifier prompt](../DataCollector/prompts/agent2_ornithology_verifier.md). Record the pipeline signature and models in `DataCollector/verification_log.csv`.
3. Validate required fields, types, and ranges. Check scientific names, taxonomy, conservation status, distribution, and other consequential claims against relevant references before import. Record disputed or uncertain claims with their evidence.
4. Preserve the distinction between source facts, normalized values, and generated summaries. Verification flags describe an observed review result with its date. Keep exact supported values and ranges.
5. Keep reviewed inputs and import results available for audit. Follow [the operational rules](../AGENTS.md#operational-boundaries) before running database commands.

## Insert original batches

[The v1 importer](../src/scripts/insert-birds.js) reads `data/birds/<N>.json`, transforms the fields, skips duplicate scientific names, and assigns serials. Its arguments select batches.

```bash
pnpm insert-birds "56-60"
pnpm insert-birds "[56,58,60]"
```

## Apply v2 enrichment

[The v2 importer](../src/scripts/upsert-birds-v2.js) reads local inputs in `data/birdsV2/<N>.json`. Those inputs are ignored by Git and must be supplied separately. Fields added in v2 include measurements, seasonality, identification notes such as call and juvenile descriptions, and similar species. Older records can omit those fields.

```bash
pnpm upsert-birds-v2 "42"
pnpm upsert-birds-v2 "41-45"
pnpm upsert-birds-v2 "[41,43]"
```

Batch `N` covers serials `(N - 1) * 10 + 1` through `N * 10`. Position in the batch matters. The importer validates required keys, then matches by scientific name first and expected serial second. It updates enrichment fields on a match while preserving identity, taxonomy, and verification fields. It creates a new bird when neither lookup succeeds. Review `invalid` and `name_mismatch_unverified` results in `DataCollector/logs/upsert-v2-*.json`. A name mismatch can still apply enrichment to the occupied serial, so compare the two names and confirm they refer to the same bird.

## Verify against eBird

[The verifier](../src/scripts/verify-birds.js) compares existing records to [the local eBird taxonomy CSV](../DataCollector/ebird.csv). It can set the species code, correct taxonomy fields, and write per-field verification metadata. Its arguments select serials.

```bash
pnpm verify-birds "1-10"
pnpm verify-birds "[23,56,67]"
```

Read `DataCollector/logs/verify-*.json` after a run. Report counts by match method, noteworthy corrections, and failed entries. Compare failures to the CSV and keep unresolved entries in [`DataCollector/retry.json`](../DataCollector/retry.json) with the serial, stored names, proposed accepted name if known, and reason. Re-run after any record corrections have been reviewed. A taxonomy check does not verify other bird facts.

If a dataset still stores `bestSeenAt` as a string, [the migration script](../src/scripts/migrate-best-seen-at.js) can convert it to an array. Keep legacy string records readable in the client.
