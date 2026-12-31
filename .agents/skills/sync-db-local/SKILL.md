---
name: sync-db-local
description: >-
  Syncs or dumps MongoDB bird and image-metadata collections to local gitignored
  JSON snapshots (`data/local-dump/`) with strict zero-retention handling of the
  database connection string. Activate whenever the user asks to sync DB data to
  local, create a local backup/dump, or pull production/Atlas records locally.
---

# Sync / Dump MongoDB to Local Snapshot & Local MongoDB (Zero Credential Retention)

Creates a deterministic local JSON copy of the `birds` and `meta` collections in `data/local-dump/` (gitignored) **and** mirrors both collections into the local MongoDB instance at `mongodb://127.0.0.1:27017/featherBase` (configurable via `LOCAL_MONGO_DB`), without ever storing, echoing, or remembering the cloud MongoDB connection string.

## Non-Negotiable Security & Privacy Guardrails

1. **NEVER read, print, log, or save the connection string**:
   - Do **not** read `.env` with `read_file` or `cat`.
   - Do **not** write any connection string to `.env`, scratch files, artifacts, Markdown ledgers, Git commits, or conversation summaries.
   - Never pass a connection string as a CLI flag (`--uri ...`), because CLI arguments appear in process tables and tool transcripts.
2. **Prefer zero-context execution**:
   - First try running `pnpm db:sync-local` (or `pnpm db:dump` for an archived timestamped snapshot). Node loads `.env` (`MONGO_DB`) directly inside the child process without exposing the string to the agent.
   - If `MONGO_DB` is not set in `.env`, instruct the user to run **`pnpm db:dump --prompt-uri`** in their terminal — it prompts with **muted/hidden echo**, connects in memory for the single dump, wipes the variable, and disconnects, so the secret never enters chat history at all.
   - If the user explicitly supplies a one-time URI in chat anyway, pass it only via ephemeral stdin (`--prompt-uri`) in a single unsaved run, never echo it back, and remind them to rotate if needed.

---

## Commands

| Goal | Command | Output / Target |
| --- | --- | --- |
| Sync Atlas → local JSON mirror **and** `localhost:27017/featherBase` | `pnpm db:sync-local` | `data/local-dump/latest/` + local Mongo `featherBase` (`birds`, `meta`) |
| Sync Atlas → local JSON + timestamped backup **and** local Mongo | `pnpm db:dump` | `data/local-dump/latest/` + `snapshots/dump-<ISO>/` + local Mongo `featherBase` |
| Hydrate `localhost:27017/featherBase` directly from `data/local-dump/latest/` (no Atlas call) | `node src/scripts/sync-db-local.js --from-local-dump` | Local Mongo `featherBase` (`birds`, `meta`) |
| Dump JSON files only (skip local `mongod`) | `pnpm db:sync-local -- --skip-local-mongo` | `data/local-dump/latest/` |
| One-time hidden TTY prompt (when `.env` has no `MONGO_DB`) | `pnpm db:dump --prompt-uri` | Same as `db:dump`; URI is muted & discarded immediately |

---

## Execution & Verification Procedure

1. Run `pnpm db:sync-local` (or `pnpm db:dump` before a batch import so a pre-import restore point exists).
   - Note: Reaching MongoDB Atlas over the network requires running outside the network-isolated sandbox (`BypassSandbox: true`) if sandboxed DNS/outbound TCP is blocked. Try sandboxed first per workspace rules.
2. Inspect only `data/local-dump/latest/manifest.json` (which contains strictly counts and timestamps — zero credentials):
   - Confirm `birdsCount`, `metaCount`, `minSerial`, `maxSerial`, `v2RecordsCount`, and `verifiedRecordsCount`.
3. Confirm `git status --short` stays clean (`data/local-dump/*` is gitignored and must never be committed).
