import path from 'path';
import { fileURLToPath } from 'url';
import { readFile, writeFile } from 'fs/promises';
import { PIPELINE_SIGNATURE, validateBirdRecord } from './birdBatchSchema.js';
import { csvEscape } from './build-species-list.js';
import { readCsvObjects } from './ebirdCsv.js';

const VERIFICATION_CSV_PATH = path.join(process.cwd(), 'DataCollector/verification_log.csv');
const MASTER_CSV_PATH = path.join(process.cwd(), 'DataCollector/india_birds_master.csv');

const HEADERS = [
  'serial_number', 'common_name', 'scientific_name', 'ebird_slug', 'pipeline_version',
  'verification_status', 'verified_date', 'source', 'draft_model', 'verifier_model',
  'corrections_count', 'notes',
];

function toAuditCsvRow(rec, ebirdSlug) {
  return {
    serial_number: rec.Serial_Number,
    common_name: rec.Name,
    scientific_name: rec.Scientific_Name,
    ebird_slug: ebirdSlug,
    pipeline_version: rec.Verification.pipeline_version || PIPELINE_SIGNATURE,
    verification_status: rec.Verification.status,
    verified_date: rec.Verification.date,
    source: rec.Verification.source,
    draft_model: rec.Verification.draft_model,
    verifier_model: rec.Verification.verifier_model,
    corrections_count: rec.Verification.corrections_count ?? 0,
    notes: rec.Verification.notes || '',
  };
}

export async function appendBatchVerificationCsv(batchFilePath, csvPath = VERIFICATION_CSV_PATH) {
  const records = JSON.parse(await readFile(batchFilePath, 'utf8'));
  const masterRows = await readCsvObjects(MASTER_CSV_PATH);
  const slugBySerial = new Map(masterRows.map((r) => [Number(r.serial_number), r.ebird_slug || '']));

  const existingRows = await readCsvObjects(csvPath);
  const bySerial = new Map(existingRows.map((r) => [Number(r.serial_number), r]));

  for (const rec of records) {
    validateBirdRecord(rec);
    if (!rec.Serial_Number || !rec.Verification) {
      throw new Error(`Record "${rec.Name}" must include Serial_Number and Verification to log audit row.`);
    }
    bySerial.set(rec.Serial_Number, toAuditCsvRow(rec, slugBySerial.get(rec.Serial_Number) || ''));
  }

  const sorted = [...bySerial.values()].sort((a, b) => Number(a.serial_number) - Number(b.serial_number));
  const outLines = [
    HEADERS.join(','),
    ...sorted.map((row) => HEADERS.map((h) => csvEscape(row[h])).join(',')),
  ];

  await writeFile(csvPath, `${outLines.join('\n')}\n`, 'utf8');
  return sorted.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const target = process.argv[2];
  if (!target) {
    console.error('Usage: node src/scripts/record-batch-verification.js <batch.json>');
    process.exit(1);
  }
  const total = await appendBatchVerificationCsv(path.resolve(process.cwd(), target));
  console.info(`Updated ${VERIFICATION_CSV_PATH} (${total} verified species recorded).`);
}
