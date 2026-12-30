import path from 'path';
import { fileURLToPath } from 'url';
import { PIPELINE_SIGNATURE } from './birdBatchSchema.js';
import { parseCatalogNumbers } from './catalogNumbers.js';
import { readCsvObjects } from './ebirdCsv.js';

const MASTER_CSV_PATH = path.join(process.cwd(), 'DataCollector/india_birds_master.csv');
const VERIFICATION_CSV_PATH = path.join(process.cwd(), 'DataCollector/verification_log.csv');

function parseOption(args, flag, fallback) {
  const idx = args.indexOf(flag);
  return idx !== -1 ? args[idx + 1] : fallback;
}

function resolveRowSignature(r, audit) {
  if (!audit) return r.pipeline_signature || '';
  return audit.pipeline_version || PIPELINE_SIGNATURE;
}

function resolveRowImageStatus(r) {
  if (r.image_status) return r.image_status;
  return r.has_images === 'true' ? 'complete' : 'pending';
}

function summarizeBatchRow(r, verifiedBySerial) {
  const serial = Number(r.serial_number);
  const audit = verifiedBySerial.get(serial);
  const pipelineSignature = resolveRowSignature(r, audit);
  const imageStatus = resolveRowImageStatus(r);

  return {
    serial,
    name: r.common_name,
    scientificName: r.scientific_name,
    ebirdSlug: r.ebird_slug,
    dataStatus: audit ? 'v3_verified' : r.data_status,
    pipelineSignature,
    verifiedByWorkflow: pipelineSignature === PIPELINE_SIGNATURE,
    verifiedDate: audit ? (audit.verified_date || null) : null,
    models: audit ? `${audit.draft_model} -> ${audit.verifier_model}` : null,
    imageStatus,
    needsImageScrape: imageStatus === 'pending',
  };
}

function selectPool(rows, track, isV3Done) {
  if (track === 'enrich') {
    return rows.filter((r) => r.data_status === 'v1_needs_v2' && !isV3Done(r));
  }
  if (track === 'reverify-legacy') {
    return rows.filter((r) => r.data_status === 'v2_legacy' && !isV3Done(r));
  }
  return rows.filter((r) => r.data_status === 'pending_new' && !isV3Done(r));
}

async function main() {
  const args = process.argv.slice(2);
  const batchSize = Number(parseOption(args, '--batch-size', '12'));
  const track = parseOption(args, '--track', 'new');
  const explicitSerialsArg = parseOption(args, '--serials', null);

  const rows = await readCsvObjects(MASTER_CSV_PATH);
  if (!rows.length) {
    console.error('DataCollector/india_birds_master.csv not found. Run: pnpm pipeline:build-list');
    process.exit(1);
  }

  const verifiedLogs = await readCsvObjects(VERIFICATION_CSV_PATH);
  const verifiedBySerial = new Map(verifiedLogs.map((r) => [Number(r.serial_number), r]));
  const isV3Done = (r) => r.pipeline_signature === PIPELINE_SIGNATURE
    || verifiedBySerial.has(Number(r.serial_number));

  let selectedRows;
  if (explicitSerialsArg) {
    const requestedSet = new Set(parseCatalogNumbers(explicitSerialsArg, { allowSingle: true }));
    selectedRows = rows.filter((r) => requestedSet.has(Number(r.serial_number)));
  } else {
    selectedRows = selectPool(rows, track, isV3Done).slice(0, batchSize);
  }

  const batchItems = selectedRows.map((r) => summarizeBatchRow(r, verifiedBySerial));

  console.info(JSON.stringify({
    pipelineSignature: PIPELINE_SIGNATURE,
    summary: {
      totalSpecies: rows.length,
      v3WorkflowVerified: rows.filter(isV3Done).length,
      v2LegacyUnverified: rows.filter((r) => r.data_status === 'v2_legacy' && !isV3Done(r)).length,
      v1NeedsV2Enrichment: rows.filter((r) => r.data_status === 'v1_needs_v2' && !isV3Done(r)).length,
      pendingNewSpecies: rows.filter((r) => r.data_status === 'pending_new' && !isV3Done(r)).length,
      imagesComplete: rows.filter((r) => r.image_status === 'complete' || r.has_images === 'true').length,
      imagesUnavailableExtinctOrMissingOnSource: rows.filter(
        (r) => r.image_status === 'no_images_available',
      ).length,
      imagesPendingScrape: rows.filter(
        (r) => (r.image_status || (r.has_images === 'true' ? 'complete' : 'pending')) === 'pending',
      ).length,
    },
    selectionMode: explicitSerialsArg ? `explicit (${explicitSerialsArg})` : `track:${track}`,
    serialsAlreadyV3Verified: batchItems.filter((b) => b.verifiedByWorkflow).map((b) => b.serial),
    serialsNeedingTextPipeline: batchItems.filter((b) => !b.verifiedByWorkflow).map((b) => b.serial),
    serialsNeedingImages: batchItems.filter((b) => b.needsImageScrape).map((b) => b.serial),
    serialsSkippingImages: batchItems.filter((b) => !b.needsImageScrape).map((b) => ({
      serial: b.serial,
      reason: b.imageStatus,
    })),
    batchDetails: batchItems,
  }, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
