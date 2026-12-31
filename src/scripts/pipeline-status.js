import path from 'path';
import { fileURLToPath } from 'url';
import { PIPELINE_SIGNATURE } from './birdBatchSchema.js';
import { parseCatalogNumbers } from './catalogNumbers.js';
import { readCsvObjects } from './ebirdCsv.js';

const MASTER_CSV_PATH = path.join(process.cwd(), 'DataCollector/india_birds_master.csv');
const VERIFICATION_CSV_PATH = path.join(process.cwd(), 'DataCollector/verification_log.csv');
const BATCH_SIZE = 10;

function parseOption(args, flag, fallback) {
  const idx = args.indexOf(flag);
  return idx !== -1 ? args[idx + 1] : fallback;
}

function formatCompactRanges(serials) {
  if (!serials.length) return '';
  const sorted = [...new Set(serials)].sort((a, b) => a - b);
  const ranges = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start}-${end}`);
  return ranges.join(',');
}

export function validateSerialsAgainstCatalog(requestedSerials, maxSerial) {
  const outOfBounds = requestedSerials.filter((s) => s < 1 || s > maxSerial);
  if (outOfBounds.length) {
    throw new Error(
      `Serial(s) out of catalog range (1-${maxSerial}): ${formatCompactRanges(outOfBounds)}.`,
    );
  }
}

export function buildPreflightPlan(batchItems, maxSerial) {
  const warnings = [];
  const taxonomicFlags = batchItems
    .filter((b) => b.taxonomicReviewNeeded)
    .map((b) => ({
      serial: b.serial,
      name: b.name,
      scientificName: b.scientificName,
      status: b.sciNameVerificationStatus,
    }));

  if (taxonomicFlags.length) {
    warnings.push(
      `Taxonomic review required for ${taxonomicFlags.length} species: `
      + `${taxonomicFlags.map((f) => `#${f.serial} (${f.name})`).join(', ')}.`,
    );
  }

  const byBatch = new Map();
  for (const item of batchItems) {
    const batchNo = Math.ceil(item.serial / BATCH_SIZE);
    if (!byBatch.has(batchNo)) byBatch.set(batchNo, []);
    byBatch.get(batchNo).push(item);
  }

  const batchPlan = [...byBatch.entries()]
    .sort(([a], [b]) => a - b)
    .map(([batchNo, items]) => {
      const expectedStart = (batchNo - 1) * BATCH_SIZE + 1;
      const expectedEnd = Math.min(batchNo * BATCH_SIZE, maxSerial);
      const expectedCount = expectedEnd - expectedStart + 1;
      const isAlignedFullBatch = items.length === expectedCount;

      if (!isAlignedFullBatch) {
        warnings.push(
          `Batch ${batchNo} (#${expectedStart}-${expectedEnd}) is partially selected `
          + `(${items.length}/${expectedCount} spp: ${formatCompactRanges(items.map((i) => i.serial))}).`,
        );
      }

      return {
        batchNo,
        file: `data/birdsV2/${batchNo}.json`,
        range: `${expectedStart}-${expectedEnd}`,
        serials: items.map((i) => i.serial),
        pendingTextSerials: items.filter((i) => !i.verifiedByWorkflow).map((i) => i.serial),
        pendingImageSerials: items.filter((i) => i.needsImageScrape).map((i) => i.serial),
        taxonomicFlags: items.filter((i) => i.taxonomicReviewNeeded).map((i) => i.serial),
        tracks: [...new Set(items.map((i) => i.dataStatus))],
        isAlignedFullBatch,
      };
    });

  let suggestedAlignedRanges = null;
  const fullBatches = batchPlan.filter((b) => b.isAlignedFullBatch);
  if (batchPlan.some((b) => !b.isAlignedFullBatch) && batchItems.length > 0) {
    const firstBatch = batchPlan[0];
    const lastBatch = batchPlan[batchPlan.length - 1];
    const expandStart = (firstBatch.batchNo - 1) * BATCH_SIZE + 1;
    const expandEnd = Math.min(lastBatch.batchNo * BATCH_SIZE, maxSerial);
    suggestedAlignedRanges = {
      trimToFullBatches: fullBatches.length
        ? formatCompactRanges(fullBatches.flatMap((b) => b.serials))
        : null,
      expandToFullBatches: `${expandStart}-${expandEnd}`,
    };
  }

  const pendingImages = batchItems.filter((b) => b.needsImageScrape).map((b) => b.serial);
  const imageHandOffCommand = pendingImages.length
    ? `pnpm pipeline:collect-images "${formatCompactRanges(pendingImages)}"`
    : null;

  return {
    warnings,
    suggestedAlignedRanges,
    taxonomicFlags,
    imageHandOffCommand,
    batchPlan,
  };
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
    sciNameVerificationStatus: r.sci_name_verification_status || 'unknown',
    taxonomicReviewNeeded: r.sci_name_verification_status === 'unverified_needs_taxonomic_review',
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

  const maxSerial = Math.max(...rows.map((r) => Number(r.serial_number)));
  let selectedRows;
  if (explicitSerialsArg) {
    const requestedSerials = parseCatalogNumbers(explicitSerialsArg, { allowSingle: true });
    validateSerialsAgainstCatalog(requestedSerials, maxSerial);
    const requestedSet = new Set(requestedSerials);
    selectedRows = rows.filter((r) => requestedSet.has(Number(r.serial_number)));
  } else {
    selectedRows = selectPool(rows, track, isV3Done).slice(0, batchSize);
  }

  const batchItems = selectedRows.map((r) => summarizeBatchRow(r, verifiedBySerial));
  const preflight = buildPreflightPlan(batchItems, maxSerial);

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
    preflight,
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
