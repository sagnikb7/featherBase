/* eslint-disable no-console */

/**
 * verify-birds.js
 *
 * Cross-references our bird DB records against the eBird taxonomy CSV and:
 *   - Sets speciesCode and ebirdSlug on each bird
 *   - Verifies / corrects scientificName, order, family, commonGroup
 *   - Writes structured verification metadata (verified, date, source) into `verification`
 *   - Produces a JSON log file in DataCollector/logs/
 *
 * Usage:
 *   node src/scripts/verify-birds.js "[23,56,67]"    -- explicit list
 *   node src/scripts/verify-birds.js "34-67"         -- inclusive range
 */

import path from 'path';
import { fileURLToPath } from 'url';
import { writeFile, mkdir } from 'fs/promises';
import { parseCatalogNumbers } from './catalogNumbers.js';
import { requireMongoURI, runCatalogScript } from './catalogScript.js';
import { DEFAULT_EBIRD_CSV_PATH, loadEbirdCsv } from './ebirdCsv.js';

import birdBasicModel from '#models/birdBasicModel.js';
import { generateMD5Hash } from '#utils/common.js';

const LOG_DIR = path.join(process.cwd(), 'DataCollector/logs');
const VERIFICATION_SOURCE = 'eBird';
const TODAY = new Date().toISOString().split('T')[0];

function makeBirdLog(bird) {
  return {
    serialNumber: bird.serialNumber,
    name: bird.name,
    scientificName: bird.scientificName,
    runTimestamp: new Date().toISOString(),
    matchMethod: null,
    matchedCsvRow: null,
    operations: [],
  };
}

function logOp(entry, op) {
  entry.operations.push({ timestamp: new Date().toISOString(), ...op });
}

async function applyPatch(serialNumber, patch) {
  const $set = {};

  for (const [key, value] of Object.entries(patch)) {
    if (key === 'verification' && typeof value === 'object') {
      for (const [subKey, subValue] of Object.entries(value)) {
        $set[`verification.${subKey}`] = subValue;
      }
    } else {
      $set[key] = value;
    }
  }

  await birdBasicModel.update({ serialNumber }, { $set });
}

function matchBird(bird, scientificNameMap, commonNameMap, entry, patch) {
  const byScientificName = scientificNameMap.get(bird.scientificName?.toLowerCase());
  if (byScientificName?.category === 'species') {
    entry.matchMethod = 'scientificName';
    return byScientificName;
  }

  const byCommonName = commonNameMap.get(bird.name?.toLowerCase());
  if (byCommonName?.category !== 'species') {
    entry.matchMethod = 'failed';
    logOp(entry, {
      field: 'match',
      action: 'failed',
      reason: 'No match in CSV by scientific name or common name (species category)',
    });
    return null;
  }

  entry.matchMethod = 'commonName';
  if (byCommonName.scientificName && byCommonName.scientificName !== bird.scientificName) {
    logOp(entry, {
      field: 'scientificName',
      action: 'corrected',
      oldValue: bird.scientificName,
      newValue: byCommonName.scientificName,
      reason: 'matched via common name; adopting CSV scientific name',
    });
    patch.scientificName = byCommonName.scientificName;
  }
  return byCommonName;
}

function setVerification(patch, field, verification) {
  patch.verification ??= {};
  patch.verification[field] = verification;
}

function recordVerification(bird, entry, patch, field) {
  const existing = bird.verification?.[field];
  const logField = `verification.${field}`;
  if (existing?.verified) {
    logOp(entry, {
      field: logField,
      action: 'already_verified',
      date: existing.date,
      source: existing.source || VERIFICATION_SOURCE,
    });
  } else {
    logOp(entry, { field: logField, action: 'verified', date: TODAY, source: VERIFICATION_SOURCE });
    setVerification(patch, field, { verified: true, date: TODAY, source: VERIFICATION_SOURCE });
  }
}

function sameTaxonomyValue(dbValue, csvValue) {
  return dbValue?.trim().toLowerCase() === csvValue.trim().toLowerCase();
}

function verifyOrder(bird, csvOrder, entry, patch) {
  if (!csvOrder) return;
  if (sameTaxonomyValue(bird.order, csvOrder)) {
    recordVerification(bird, entry, patch, 'order');
    return;
  }

  logOp(entry, {
    field: 'order',
    action: 'mismatch',
    dbValue: bird.order,
    csvValue: csvOrder,
    note: 'verification NOT set; manual review required',
  });
  setVerification(patch, 'order', {
    verified: false,
    mismatch: { db: bird.order, csv: csvOrder },
    date: TODAY,
    source: VERIFICATION_SOURCE,
  });
}

function verifyFamily(bird, csvFamily, entry, patch) {
  if (!csvFamily) return;
  if (sameTaxonomyValue(bird.family, csvFamily)) {
    recordVerification(bird, entry, patch, 'family');
    return;
  }

  logOp(entry, {
    field: 'family',
    action: 'corrected',
    oldValue: bird.family,
    newValue: csvFamily,
    reason: 'CSV FAMILY_SCI_NAME is authoritative',
  });
  patch.family = csvFamily;
  setVerification(patch, 'family', { verified: true, date: TODAY, source: VERIFICATION_SOURCE });
}

function verifyGroup(bird, csvGroup, entry, patch) {
  if (!csvGroup) return;
  if (bird.commonGroup === csvGroup) {
    recordVerification(bird, entry, patch, 'commonGroup');
    return;
  }

  logOp(entry, {
    field: 'commonGroup',
    action: bird.commonGroup ? 'corrected' : 'set',
    oldValue: bird.commonGroup || null,
    newValue: csvGroup,
    reason: 'CSV FAMILY_COM_NAME is authoritative',
  });
  patch.commonGroup = csvGroup;
  setVerification(patch, 'commonGroup', { verified: true, date: TODAY, source: VERIFICATION_SOURCE });
}

export async function processBird(bird, scientificNameMap, commonNameMap) {
  const entry = makeBirdLog(bird);
  const patch = {};

  const csvRow = matchBird(bird, scientificNameMap, commonNameMap, entry, patch);
  if (!csvRow) return entry;

  entry.matchedCsvRow = Object.fromEntries(
    Object.entries(csvRow).filter(([, v]) => v !== ''),
  );

  patch.hash = generateMD5Hash(csvRow.scientificName);

  if (csvRow.speciesCode && csvRow.speciesCode !== bird.speciesCode) {
    logOp(entry, {
      field: 'speciesCode',
      action: bird.speciesCode ? 'updated' : 'set',
      oldValue: bird.speciesCode || null,
      newValue: csvRow.speciesCode,
    });
    patch.speciesCode = csvRow.speciesCode;
  } else if (csvRow.speciesCode) {
    logOp(entry, { field: 'speciesCode', action: 'unchanged', value: csvRow.speciesCode });
  }

  if (csvRow.speciesCode && csvRow.speciesCode !== bird.ebirdSlug) {
    patch.ebirdSlug = csvRow.speciesCode;
  }

  recordVerification(bird, entry, patch, 'scientificName');
  verifyOrder(bird, csvRow.order, entry, patch);
  verifyFamily(bird, csvRow.familySciName, entry, patch);
  verifyGroup(bird, csvRow.familyComName, entry, patch);

  await applyPatch(bird.serialNumber, patch);
  logOp(entry, { field: 'db', action: 'patched', fields: Object.keys(patch) });

  return entry;
}

async function verifyBirds(rawArg, serialNumbers) {
  const { scientificNameMap, commonNameMap } = await loadEbirdCsv(DEFAULT_EBIRD_CSV_PATH);
  console.log(`CSV loaded: ${scientificNameMap.size} scientific names, ${commonNameMap.size} species common names`);

  const runLog = {
    runId: `verify-${Date.now()}`,
    startedAt: new Date().toISOString(),
    input: rawArg,
    totalRequested: serialNumbers.length,
    results: {
      matched_scientific: 0,
      matched_common: 0,
      failed: 0,
    },
    birds: [],
  };

  for (const serial of serialNumbers) {
    process.stdout.write(`  [${serial}] `);

    const [bird] = await birdBasicModel.get({ serialNumber: serial });
    if (!bird) {
      console.log('not found in DB — skipped');
      runLog.birds.push({
        serialNumber: serial,
        runTimestamp: new Date().toISOString(),
        matchMethod: 'not_in_db',
        operations: [],
      });
      continue;
    }

    const entry = await processBird(bird, scientificNameMap, commonNameMap);
    runLog.birds.push(entry);

    if (entry.matchMethod === 'scientificName') runLog.results.matched_scientific += 1;
    else if (entry.matchMethod === 'commonName') runLog.results.matched_common += 1;
    else runLog.results.failed += 1;

    console.log(`${bird.name} → ${entry.matchMethod} (${entry.operations.length} ops)`);
  }

  runLog.finishedAt = new Date().toISOString();

  await mkdir(LOG_DIR, { recursive: true });
  const logFile = path.join(LOG_DIR, `verify-${Date.now()}.json`);
  await writeFile(logFile, JSON.stringify(runLog, null, 2), 'utf8');

  console.log('\nDone.');
  console.log(`  matched by scientific name : ${runLog.results.matched_scientific}`);
  console.log(`  matched by common name     : ${runLog.results.matched_common}`);
  console.log(`  failed / not matched       : ${runLog.results.failed}`);
  console.log(`  log written to             : ${logFile}`);
}

async function main() {
  const rawArg = process.argv[2];
  let serialNumbers;

  try {
    serialNumbers = parseCatalogNumbers(rawArg);
  } catch (err) {
    console.error(`[input error] ${err.message}`);
    process.exit(1);
  }

  const first = serialNumbers[0];
  const last = serialNumbers[serialNumbers.length - 1];
  console.log(`Processing ${serialNumbers.length} birds: ${first} → ${last}`);

  await runCatalogScript(requireMongoURI(), () => verifyBirds(rawArg, serialNumbers));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
