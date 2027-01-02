#!/usr/bin/env bash
set -euo pipefail

# FeatherBase Hybrid Bird Image Collector & Compressor
# Usage:
#   bash .agents/skills/collect-bird-images/scripts/collect-and-compress.sh <serials> [--dry-run] [--force]
# Examples:
#   pnpm pipeline:collect-images "601-610"
#   pnpm pipeline:collect-images "601-610" --dry-run

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FEATHERBASE_DIR="$(cd "${SCRIPT_DIR}/../../../.." && pwd)"
PROJECTS_ROOT="$(cd "${FEATHERBASE_DIR}/.." && pwd)"

COLLECTOR_DIR="${COLLECTOR_DIR:-${PROJECTS_ROOT}/birdsImgCollector}"
BIRD_IMAGES_REPO="${BIRD_IMAGES_REPO:-${PROJECTS_ROOT}/birdImages}"
OPTIMISED_DIR="${BIRD_IMAGES_REPO}/assets/images/optimised_birds"
STAGING_DIR="${COLLECTOR_DIR}/images"
IMAGEBENCH_CLI="${IMAGEBENCH_CLI:-${PROJECTS_ROOT}/imagebench/dist/ImageBench.app/Contents/MacOS/imagebench-cli}"
DOCKER_IMAGE="birds-img-collector:local"

DRY_RUN=0
FORCE=0
SERIALS=""

for arg in "$@"; do
  case "$arg" in
    --dry-run)
      DRY_RUN=1
      ;;
    --force)
      FORCE=1
      ;;
    --help|-h)
      printf 'Usage: pnpm pipeline:collect-images "<serials>" [--dry-run] [--force]\n'
      exit 0
      ;;
    *)
      if [[ -z "$SERIALS" ]]; then
        SERIALS="$arg"
      else
        printf 'Error: unexpected argument "%s"\n' "$arg" >&2
        exit 1
      fi
      ;;
  esac
done

if [[ -z "$SERIALS" ]]; then
  printf 'Usage: pnpm pipeline:collect-images "<serials>" [--dry-run] [--force]\n' >&2
  printf 'Example: pnpm pipeline:collect-images "601-610"\n' >&2
  exit 1
fi

cd "$FEATHERBASE_DIR"

printf '==> [1/5] Checking pipeline image status for serials: %s\n' "$SERIALS"
STATUS_JSON="$(node src/scripts/pipeline-status.js --serials "$SERIALS")"

if [[ "$FORCE" -eq 1 ]]; then
  TARGET_SERIALS="$SERIALS"
  printf '    --force enabled: passing "%s" directly to birdsImgCollector.\n' "$TARGET_SERIALS"
else
  TARGET_SERIALS="$(STATUS_JSON="$STATUS_JSON" node -e '
    const data = JSON.parse(process.env.STATUS_JSON);
    const pending = data.serialsNeedingImages || [];
    const skipped = data.serialsSkippingImages || [];
    console.error(`    Pending image scrape: ${pending.length} species` + (pending.length ? ` (${pending.join(",")})` : ""));
    console.error(`    Auto-skipping:        ${skipped.length} species (already complete or no_images_available)`);
    process.stdout.write(pending.join(","));
  ')"

  if [[ -z "$TARGET_SERIALS" ]]; then
    printf '==> Nothing to scrape: all requested species already have resolved imageStatus.\n'
    exit 0
  fi
fi

if [[ "$DRY_RUN" -eq 1 ]]; then
  printf '\n[DRY RUN] Would execute:\n'
  printf '  1. Docker scrape (%s) -> target serials: %s\n' "$DOCKER_IMAGE" "$TARGET_SERIALS"
  printf '     - Collector dir : %s\n' "$COLLECTOR_DIR"
  printf '     - Staging mount : %s -> /app/images (rw)\n' "$STAGING_DIR"
  printf '     - CDN skip mount: %s -> /birdImages/assets/images/optimised_birds (ro)\n' "$OPTIMISED_DIR"
  printf '  2. Native macOS compression via imagebench-cli -> %s\n' "$OPTIMISED_DIR"
  printf '  3. Clean staged JPEGs in %s\n' "$STAGING_DIR"
  printf '  4. Refresh DataCollector/india_birds_master.csv & sync local DB snapshot\n'
  exit 0
fi

# Prerequisite checks (never print .env contents)
[[ -d "$COLLECTOR_DIR" ]] || { printf 'Error: birdsImgCollector not found at %s\n' "$COLLECTOR_DIR" >&2; exit 1; }
[[ -f "${COLLECTOR_DIR}/.env" ]] || { printf 'Error: %s/.env is missing\n' "$COLLECTOR_DIR" >&2; exit 1; }
[[ -d "$OPTIMISED_DIR" ]] || { printf 'Error: birdImages optimised_birds dir not found at %s\n' "$OPTIMISED_DIR" >&2; exit 1; }
[[ -x "$IMAGEBENCH_CLI" ]] || { printf 'Error: imagebench-cli executable not found at %s\n' "$IMAGEBENCH_CLI" >&2; exit 1; }
command -v docker >/dev/null 2>&1 || { printf 'Error: docker CLI not found on PATH\n' >&2; exit 1; }

mkdir -p "$STAGING_DIR"

printf '==> [2/5] Building %s image & scraping serials (%s) in Docker\n' "$DOCKER_IMAGE" "$TARGET_SERIALS"
docker build -t "$DOCKER_IMAGE" "$COLLECTOR_DIR"

# Load .env via Node's native --env-file parser (which strips surrounding quotes that
# raw `docker run --env-file` preserves literally) and forward only variable names
# (`-e MONGO_URI -e DB_NAME`) so secrets never appear in CLI arguments or process tables.
STAGING_DIR="$STAGING_DIR" \
OPTIMISED_DIR="$OPTIMISED_DIR" \
DOCKER_IMAGE="$DOCKER_IMAGE" \
TARGET_SERIALS="$TARGET_SERIALS" \
node --input-type=module --env-file="${COLLECTOR_DIR}/.env" -e '
  import { spawnSync } from "node:child_process";
  for (const key of ["MONGO_URI", "DB_NAME"]) {
    if (typeof process.env[key] === "string") {
      process.env[key] = process.env[key].trim().replace(/^(['"'"'"])(.*)\1$/, "$2");
    }
  }
  const res = spawnSync("docker", [
    "run", "--rm",
    "-e", "MONGO_URI",
    "-e", "DB_NAME",
    "--add-host=host.docker.internal:host-gateway",
    "-v", `${process.env.STAGING_DIR}:/app/images`,
    "-v", `${process.env.OPTIMISED_DIR}:/birdImages/assets/images/optimised_birds:ro`,
    process.env.DOCKER_IMAGE,
    process.env.TARGET_SERIALS,
  ], { stdio: "inherit" });
  process.exit(res.status ?? 1);
'

shopt -s nullglob
STAGED_JPGS=("${STAGING_DIR}"/*.jpg "${STAGING_DIR}"/*.jpeg)
shopt -u nullglob

if [[ "${#STAGED_JPGS[@]}" -eq 0 ]]; then
  printf '==> [3/5] 0 raw JPEGs staged (species may have been marked no_images_available in meta). Skipping compression.\n'
else
  printf '==> [3/5] Compressing %d staged JPEG(s) into birdImages with imagebench-cli\n' "${#STAGED_JPGS[@]}"
  "$IMAGEBENCH_CLI" compress \
    "$STAGING_DIR" \
    --output "$OPTIMISED_DIR" \
    --preset web \
    --metadata remove-all \
    --json

  # Safety check: verify every staged filename exists in OPTIMISED_DIR before deleting raw file
  MISSING_COUNT=0
  for raw_file in "${STAGED_JPGS[@]}"; do
    base_name="$(basename "$raw_file")"
    if [[ ! -f "${OPTIMISED_DIR}/${base_name}" ]]; then
      printf 'Error: expected compressed output missing: %s/%s\n' "$OPTIMISED_DIR" "$base_name" >&2
      MISSING_COUNT=$((MISSING_COUNT + 1))
    fi
  done

  if [[ "$MISSING_COUNT" -gt 0 ]]; then
    printf 'Error: %d file(s) missing in %s; keeping staged files in %s.\n' "$MISSING_COUNT" "$OPTIMISED_DIR" "$STAGING_DIR" >&2
    exit 1
  fi

  rm -f "${STAGED_JPGS[@]}"
  printf '    Verified %d compressed JPEG(s) in birdImages and cleared staging folder.\n' "${#STAGED_JPGS[@]}"
fi

printf '==> [4/5] Refreshing DataCollector/india_birds_master.csv\n'
node src/scripts/build-species-list.js

printf '==> [5/5] Syncing MongoDB Atlas -> local dump & local MongoDB\n'
node --env-file-if-exists=.env src/scripts/sync-db-local.js

if command -v cwebp >/dev/null 2>&1; then
  printf '==> Generating list thumbnails into birdImages/assets/images/thumbs for serials (%s)\n' "$TARGET_SERIALS"
  node src/scripts/generate-thumbs.js --serials "$TARGET_SERIALS"
else
  printf 'Warning: cwebp not found; skipping birdImages/assets/images/thumbs/ generation.\n' >&2
fi

if [[ -f "data/avicommons/2026.json" && -f "data/local-dump/latest/birds.json" ]]; then
  printf '==> Refreshing web/src/data/avicommons-lean.json for Netlify AviCommons mode\n'
  node src/scripts/generate-avicommons-lean.js
fi

NEW_IMG_COUNT="$(git -C "$BIRD_IMAGES_REPO" status --porcelain assets/images | wc -l | tr -d ' ')"
printf '\nDone! Untracked/modified images & thumbnails ready in birdImages: %s\n' "$NEW_IMG_COUNT"
printf 'Next: update DataCollector/PIPELINE_LEDGER.md & docs/pipeline/data.js, review web/src/data/avicommons-lean.json, then commit media in birdImages (featherBase is code-only and never hosts bird photos/thumbnails).\n'
