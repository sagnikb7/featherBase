/* eslint-disable no-console */
import path from 'path';
import { fileURLToPath } from 'url';
import { readFile, writeFile, mkdir } from 'fs/promises';
import { parseCatalogNumbers } from './catalogNumbers.js';
import { requireMongoURI, runCatalogScript } from './catalogScript.js';
import {
  PIPELINE_SIGNATURE,
  normalizeNumericRange,
  sizeCategoryForLengthCm,
  validateBirdRecord,
} from './birdBatchSchema.js';
import { DEFAULT_EBIRD_CSV_PATH, loadEbirdCsv, normalizeCommonNameKey } from './ebirdCsv.js';
import birdBasicModel from '#models/birdBasicModel.js';
import { generateMD5Hash } from '#utils/common.js';

const SKIP_ON_UPDATE = new Set([
  'order', 'family', 'commonGroup', 'scientificName', 'name',
  'serialNumber', 'hash', 'speciesCode', 'ebirdSlug', 'verification',
]);

function currentVersion() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}.${month}`;
}

function escapeExactRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toStringList(input, lowercase = false) {
  const raw = Array.isArray(input) ? input : input.split(',');
  return raw.map((item) => (lowercase ? item.trim().toLowerCase() : item.trim()));
}

function resolveCsvTaxon(fc, ebirdMaps) {
  if (!ebirdMaps) return null;
  const bySci = ebirdMaps.scientificNameMap.get(fc.Scientific_Name?.trim().toLowerCase());
  if (bySci?.category === 'species') return bySci;
  const byCommon = ebirdMaps.normalizedCommonNameMap.get(normalizeCommonNameKey(fc.Name));
  return byCommon?.category === 'species' ? byCommon : null;
}

function mapVerificationMeta(meta) {
  if (!meta) return null;
  return {
    pipelineVersion: meta.pipeline_version || PIPELINE_SIGNATURE,
    verified: meta.status !== 'needs_review',
    status: meta.status,
    date: meta.date,
    source: meta.source,
    draftModel: meta.draft_model,
    verifierModel: meta.verifier_model,
    correctionsCount: meta.corrections_count ?? 0,
    notes: meta.notes ?? null,
  };
}

export function mapBirdV2(fc, csvRow = null) {
  const lengthCm = fc.Size_of_the_bird.length_cm;
  const category = fc.Size_of_the_bird.category.toLowerCase();
  const canonicalSciName = csvRow ? csvRow.scientificName : fc.Scientific_Name.trim();
  const slugFields = csvRow?.speciesCode
    ? { speciesCode: csvRow.speciesCode, ebirdSlug: csvRow.speciesCode }
    : {};

  return {
    name: fc.Name.trim(),
    scientificName: canonicalSciName,
    hash: generateMD5Hash(canonicalSciName),
    iucnStatus: fc.IUCN_status,
    habitat: toStringList(fc.Habitat, true),
    distributionRangeSize: fc.Distribution_Range_Size.toLowerCase(),
    bestSeenAt: toStringList(fc.Best_seen_at, false),
    migrationStatus: fc.Migration_status.toLowerCase(),
    seasonalityInIndia: fc.Seasonality_in_India ? fc.Seasonality_in_India.toLowerCase() : null,
    order: csvRow ? csvRow.order : fc.Order.trim(),
    family: csvRow ? csvRow.familySciName : fc.Family.trim(),
    commonGroup: csvRow ? csvRow.familyComName : fc.Common_grouping.trim(),
    rarity: Number.parseInt(fc.Rarity, 10),
    identification: fc.How_to_identify.trim(),
    colors: fc.Primary_colors_of_the_bird.trim(),
    size: category || sizeCategoryForLengthCm(lengthCm),
    lengthCm,
    weightG: normalizeNumericRange(fc.Weight_g),
    wingspanCm: normalizeNumericRange(fc.Wingspan_cm),
    callDescription: fc.Call_description ? fc.Call_description.trim() : null,
    juvenileDescription: fc.Juvenile_description ? fc.Juvenile_description.trim() : null,
    similarSpecies: Array.isArray(fc.Similar_species_in_India) ? fc.Similar_species_in_India : [],
    diet: toStringList(fc.Diet, true),
    ...slugFields,
    ...(fc.Verification ? { pipelineVersion: fc.Verification.pipeline_version || PIPELINE_SIGNATURE } : {}),
    version: currentVersion(),
  };
}

function buildUpdatePayload(mapped, verificationMeta) {
  const update = {};
  for (const [key, value] of Object.entries(mapped)) {
    if (!SKIP_ON_UPDATE.has(key) && value !== null && value !== undefined) {
      update[key] = value;
    }
  }
  const ornithology = mapVerificationMeta(verificationMeta);
  if (ornithology) update['verification.ornithology'] = ornithology;
  return update;
}

function buildInitialVerification(csvRow, verificationMeta) {
  const today = new Date().toISOString().split('T')[0];
  const verification = {};
  if (csvRow) {
    const tag = { verified: true, date: today, source: 'eBird' };
    verification.scientificName = tag;
    verification.order = tag;
    verification.family = tag;
    verification.commonGroup = tag;
  }
  const ornithology = mapVerificationMeta(verificationMeta);
  if (ornithology) verification.ornithology = ornithology;
  return verification;
}

async function findExistingBirdByTaxon(fc, csvRow) {
  const sciCandidates = new Set([fc.Scientific_Name.trim()]);
  if (csvRow?.scientificName) sciCandidates.add(csvRow.scientificName.trim());

  for (const sci of sciCandidates) {
    const exactMatch = await birdBasicModel.getOne({
      scientificName: { $regex: new RegExp(`^${escapeExactRegex(sci)}$`, 'i') },
    });
    if (exactMatch) return { record: exactMatch, matchedBy: 'scientificName' };
  }

  if (csvRow?.speciesCode) {
    const byCode = await birdBasicModel.getOne({ speciesCode: csvRow.speciesCode });
    if (byCode) return { record: byCode, matchedBy: 'speciesCode' };
  }

  return { record: null, matchedBy: null };
}

export async function processUpsertRecord(fc, targetSerial, ebirdMaps, { dryRun = false } = {}) {
  validateBirdRecord(fc);
  const csvRow = resolveCsvTaxon(fc, ebirdMaps);
  const mapped = mapBirdV2(fc, csvRow);

  if (dryRun) {
    return {
      name: mapped.name,
      scientificName: mapped.scientificName,
      serialNumber: targetSerial,
      ebirdSlug: mapped.ebirdSlug ?? null,
      outcome: 'valid_dry_run',
    };
  }

  const { record: existing, matchedBy } = await findExistingBirdByTaxon(fc, csvRow);
  if (existing) {
    const updatePayload = buildUpdatePayload(mapped, fc.Verification);
    await birdBasicModel.update({ _id: existing._id }, { $set: updatePayload });
    return {
      name: mapped.name,
      scientificName: existing.scientificName,
      outcome: 'updated',
      matchedBy,
      serialNumber: existing.serialNumber,
      fieldsUpdated: Object.keys(updatePayload),
    };
  }

  const bySerial = await birdBasicModel.getOne({ serialNumber: targetSerial });
  if (bySerial) {
    return {
      name: mapped.name,
      scientificName: mapped.scientificName,
      outcome: 'serial_conflict_skipped',
      serialNumber: targetSerial,
      dbName: bySerial.name,
      dbScientificName: bySerial.scientificName,
      note: 'Serial slot is occupied by a different species; skipped to prevent drift overwrite',
    };
  }

  const verification = buildInitialVerification(csvRow, fc.Verification);
  const newBird = {
    ...mapped,
    serialNumber: targetSerial,
    ...(Object.keys(verification).length > 0 ? { verification } : {}),
  };
  const created = await birdBasicModel.create(newBird);
  return {
    name: mapped.name,
    scientificName: mapped.scientificName,
    ebirdSlug: mapped.ebirdSlug ?? null,
    outcome: 'created',
    serialNumber: targetSerial,
    id: String(created._id),
  };
}

function expectedSerial(fileNumber, index) {
  return (fileNumber - 1) * 10 + index + 1;
}

const upsertBirds = async (fileNumbers, { dryRun = false, baseDir = 'data/birdsV2' } = {}) => {
  const ebirdMaps = await loadEbirdCsv(DEFAULT_EBIRD_CSV_PATH);
  const log = { version: currentVersion(), dryRun, files: [] };

  for (const fileNumber of fileNumbers) {
    const f = `${fileNumber}.json`;
    console.log(`\nReading ${baseDir}/${f}${dryRun ? ' (dry-run)' : ''}`);

    const birds = JSON.parse(await readFile(path.join(process.cwd(), baseDir, f), 'utf8'));
    const fileLog = { file: f, results: [] };

    for (let index = 0; index < birds.length; index += 1) {
      const fc = birds[index];
      const serial = fc.Serial_Number ?? expectedSerial(fileNumber, index);
      try {
        const res = await processUpsertRecord(fc, serial, ebirdMaps, { dryRun });
        console.log(`  [${res.outcome}] #${res.serialNumber} ${res.name} (${res.scientificName})`);
        fileLog.results.push(res);
      } catch (err) {
        console.log(`  [invalid] #${serial} ${fc.Name ?? '(unnamed)'} — ${err.message}`);
        fileLog.results.push({ name: fc.Name, serialNumber: serial, outcome: 'invalid', error: err.message });
      }
    }

    log.files.push(fileLog);
  }

  if (!dryRun) {
    const logsDir = path.join(process.cwd(), 'DataCollector/logs');
    await mkdir(logsDir, { recursive: true });
    const logPath = path.join(logsDir, `upsert-v2-${Date.now()}.json`);
    await writeFile(logPath, JSON.stringify(log, null, 2), 'utf8');
    console.log(`\nLog written → ${logPath}`);
  }

  return log;
};

export default upsertBirds;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const dirFlagIdx = args.indexOf('--dir');
  const dirValueIdx = dirFlagIdx !== -1 ? dirFlagIdx + 1 : -1;
  const baseDir = dirFlagIdx !== -1 ? args[dirValueIdx] : 'data/birdsV2';
  const rawSelection = args.find((a, idx) => !a.startsWith('--') && idx !== dirValueIdx);

  let fileNumbers;
  try {
    fileNumbers = parseCatalogNumbers(rawSelection, { allowSingle: true });
  } catch (err) {
    console.error(`[error] ${err.message}`);
    process.exit(1);
  }

  console.log(`Files to ${dryRun ? 'validate' : 'upsert'}: ${fileNumbers.join(', ')}`);

  if (dryRun) {
    const result = await upsertBirds(fileNumbers, { dryRun: true, baseDir });
    const hasInvalid = result.files.flatMap((f) => f.results).some((r) => r.outcome === 'invalid');
    if (hasInvalid) process.exit(1);
  } else {
    await runCatalogScript(requireMongoURI(), async () => {
      await upsertBirds(fileNumbers, { dryRun: false, baseDir });
      console.log('Done.');
    });
  }
}
