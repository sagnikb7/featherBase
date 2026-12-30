import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';
import { readFile, readdir, writeFile } from 'fs/promises';
import { PIPELINE_SIGNATURE } from './birdBatchSchema.js';
import {
  DEFAULT_EBIRD_CSV_PATH,
  loadEbirdCsv,
  normalizeCommonNameKey,
  readCsvObjects,
} from './ebirdCsv.js';

const WIKI_LIST_API = [
  'https://en.wikipedia.org/w/api.php',
  '?action=parse&page=List_of_birds_of_India&prop=wikitext&format=json',
].join('');
const USER_AGENT = 'FeatherBaseCatalogBot/1.0 (https://featherbase.netlify.app)';
const MASTER_CSV_PATH = path.join(process.cwd(), 'DataCollector/india_birds_master.csv');
const VERIFICATION_CSV_PATH = path.join(process.cwd(), 'DataCollector/verification_log.csv');
const DEFAULT_BIRD_IMAGES_DIR = path.resolve(process.cwd(), '../birdImages/assets/images/optimised_birds');
const DEFAULT_TASK_ERROR_LOG = path.resolve(process.cwd(), '../birdsImgCollector/src/taskerror.log');

const CSV_COLUMNS = [
  'serial_number', 'wiki_list_index', 'common_name', 'scientific_name', 'wiki_scientific_name',
  'ebird_slug', 'order', 'family', 'common_group', 'wikipedia_url', 'india_notes',
  'data_status', 'pipeline_signature', 'has_images', 'image_status', 'image_count',
  'sci_name_verification_status', 'sci_name_verified_date', 'sci_name_verification_source',
];

export function csvEscape(value) {
  const str = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function readTableRowCells(lines, startIndex) {
  const cells = [];
  for (let j = startIndex; j < lines.length; j += 1) {
    if (lines[j].startsWith('|-') || lines[j].startsWith('|}')) break;
    const line = lines[j].trim();
    if (line.startsWith('|')) {
      cells.push(...line.slice(1).split('||'));
    } else if (cells.length > 0 && !line.startsWith('!')) {
      cells[cells.length - 1] += ` ${line}`;
    }
  }
  return cells;
}

function parseSpeciesRowCells(cells, wikiIndex, currentGroup) {
  if (cells.length < 2) return null;
  const linkMatch = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/.exec(cells[0].trim());
  const sciCell = cells[1].trim();
  const sciMatch = /''([A-Z][a-z]+ [a-z-]+)''/.exec(sciCell) || /([A-Z][a-z]+ [a-z-]+)/.exec(sciCell);
  if (!linkMatch || !sciMatch) return null;

  const wikiTitle = linkMatch[1].trim();
  const cleanNotes = (cells[2] || '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^/>]*\/>/gi, '')
    .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    wikiIndex,
    wikiSection: currentGroup,
    wikiTitle,
    wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(wikiTitle.replace(/ /g, '_'))}`,
    commonName: (linkMatch[2] || wikiTitle).trim(),
    wikiScientificName: sciMatch[1].trim(),
    indiaNotes: cleanNotes,
  };
}

export function parseWikipediaIndiaListWikitext(wikitext) {
  const lines = wikitext.split('\n');
  let currentGroup = '';
  const rows = [];

  for (let i = 0; i < lines.length; i += 1) {
    const heading = /^==\s*([^=]+?)\s*==$/.exec(lines[i]);
    if (heading) {
      currentGroup = heading[1].trim();
    } else if (lines[i].startsWith('|-')) {
      const cells = readTableRowCells(lines, i + 1);
      const parsed = parseSpeciesRowCells(cells, rows.length + 1, currentGroup);
      if (parsed) rows.push(parsed);
    }
  }
  return rows;
}

export function resolveEbirdVerification(commonName, scientificName, ebirdMaps, verifiedDate) {
  const bySci = ebirdMaps.scientificNameMap.get(scientificName?.toLowerCase());
  if (bySci?.category === 'species') {
    return {
      ebirdScientificName: bySci.scientificName,
      ebirdSlug: bySci.speciesCode,
      order: bySci.order,
      family: bySci.familySciName,
      commonGroup: bySci.familyComName,
      status: 'verified_scientific_name',
      date: verifiedDate,
      source: 'eBird_taxonomy_csv',
    };
  }

  const byCommon = ebirdMaps.commonNameMap.get(commonName?.toLowerCase())
    || ebirdMaps.normalizedCommonNameMap.get(normalizeCommonNameKey(commonName));
  if (byCommon?.category === 'species') {
    return {
      ebirdScientificName: byCommon.scientificName,
      ebirdSlug: byCommon.speciesCode,
      order: byCommon.order,
      family: byCommon.familySciName,
      commonGroup: byCommon.familyComName,
      status: 'verified_synonym_via_common_name',
      date: verifiedDate,
      source: 'eBird_taxonomy_csv',
    };
  }

  return {
    ebirdScientificName: '',
    ebirdSlug: '',
    order: '',
    family: '',
    commonGroup: '',
    status: 'unverified_needs_taxonomic_review',
    date: verifiedDate,
    source: 'Wikipedia_IOC_13.1',
  };
}

async function loadV2SignaturesBySerial(birdsV2Dir) {
  const sigBySerial = new Map();
  if (!existsSync(birdsV2Dir)) return sigBySerial;
  const v2Files = (await readdir(birdsV2Dir)).filter((f) => /^\d+\.json$/.test(f));
  for (const file of v2Files) {
    const batchNo = Number.parseInt(file, 10);
    const records = JSON.parse(await readFile(path.join(birdsV2Dir, file), 'utf8'));
    records.forEach((rec, idx) => {
      const serial = rec.Serial_Number ?? ((batchNo - 1) * 10 + idx + 1);
      const sig = rec.Verification
        ? (rec.Verification.pipeline_version || PIPELINE_SIGNATURE)
        : 'legacy-v2-2026.04';
      sigBySerial.set(serial, sig);
    });
  }
  return sigBySerial;
}

async function loadExistingCatalogState() {
  const birdsDir = path.join(process.cwd(), 'data/birds');
  const verifyLogPath = path.join(process.cwd(), 'DataCollector/logs/verify-1776950723301.json');
  const sigBySerial = await loadV2SignaturesBySerial(path.join(process.cwd(), 'data/birdsV2'));
  const verifiedCsv = await readCsvObjects(VERIFICATION_CSV_PATH);
  for (const row of verifiedCsv) {
    sigBySerial.set(Number(row.serial_number), row.pipeline_version || PIPELINE_SIGNATURE);
  }

  const verifyBySerial = new Map();
  if (existsSync(verifyLogPath)) {
    const vlog = JSON.parse(await readFile(verifyLogPath, 'utf8'));
    for (const entry of vlog.birds || []) verifyBySerial.set(entry.serialNumber, entry);
  }

  if (!existsSync(birdsDir)) return { existingBirds: [], sigBySerial };
  const v1Files = (await readdir(birdsDir))
    .filter((f) => /^\d+\.json$/.test(f))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

  const existingBirds = [];
  for (const file of v1Files) {
    const batchNo = Number.parseInt(file, 10);
    const records = JSON.parse(await readFile(path.join(birdsDir, file), 'utf8'));
    records.forEach((rec, idx) => {
      const serialNumber = (batchNo - 1) * 10 + idx + 1;
      existingBirds.push(buildExistingBirdEntry(rec, serialNumber, verifyBySerial, sigBySerial));
    });
  }
  return { existingBirds, sigBySerial };
}

function statusForSignature(sig) {
  if (sig === PIPELINE_SIGNATURE) return 'v3_verified';
  if (sig.startsWith('legacy-v2')) return 'v2_legacy';
  return 'v1_needs_v2';
}

function buildExistingBirdEntry(rec, serialNumber, verifyBySerial, sigBySerial) {
  const verified = verifyBySerial.get(serialNumber);
  const matched = verified && verified.matchedCsvRow;
  const dbSci = (matched && matched.scientificName)
    || (verified && verified.scientificName)
    || rec.Scientific_Name;
  const sig = sigBySerial.get(serialNumber) || 'legacy-v1-2024';

  return {
    serialNumber,
    v1Name: rec.Name,
    v1ScientificName: rec.Scientific_Name,
    dbScientificName: dbSci,
    dbSpeciesCode: (matched && matched.speciesCode) || '',
    dataStatus: statusForSignature(sig),
    pipelineSignature: sig,
  };
}

async function loadNoImageSerialSet(taskErrorPath) {
  const set = new Set();
  if (!taskErrorPath || !existsSync(taskErrorPath)) return set;
  const raw = await readFile(taskErrorPath, 'utf8');
  for (const line of raw.split('\n')) {
    const n = Number(line.trim());
    if (Number.isInteger(n) && n >= 1) set.add(n);
  }
  return set;
}

async function loadImageCountsByPrefix(imagesDir) {
  const counts = new Map();
  if (!imagesDir || !existsSync(imagesDir)) return counts;
  const files = await readdir(imagesDir);
  for (const file of files) {
    if (!file.startsWith('.') && /\.(?:jpe?g|png|webp)$/i.test(file)) {
      const [prefix] = file.split('-');
      if (prefix) {
        const sciKey = prefix.replace(/_/g, ' ').toLowerCase();
        counts.set(sciKey, (counts.get(sciKey) || 0) + 1);
      }
    }
  }
  return counts;
}

function indexExistingBirds(existingBirds) {
  const bySci = new Map();
  const byCode = new Map();
  const byNormCommon = new Map();
  for (const b of existingBirds) {
    bySci.set(b.v1ScientificName.toLowerCase(), b);
    bySci.set(b.dbScientificName.toLowerCase(), b);
    if (b.dbSpeciesCode) byCode.set(b.dbSpeciesCode.toLowerCase(), b);
    byNormCommon.set(normalizeCommonNameKey(b.v1Name), b);
  }
  return { bySci, byCode, byNormCommon };
}

function findExistingMatch(w, ebirdInfo, indices) {
  return indices.bySci.get(w.wikiScientificName.toLowerCase())
    || (ebirdInfo.ebirdScientificName && indices.bySci.get(ebirdInfo.ebirdScientificName.toLowerCase()))
    || (ebirdInfo.ebirdSlug && indices.byCode.get(ebirdInfo.ebirdSlug.toLowerCase()))
    || indices.byNormCommon.get(normalizeCommonNameKey(w.commonName));
}

function sumCandidateImages(names, imageCountsBySci) {
  const uniqueKeys = new Set(names.filter(Boolean).map((n) => n.toLowerCase()));
  let total = 0;
  for (const key of uniqueKeys) total += imageCountsBySci.get(key) || 0;
  return total;
}

function computeImageStatus(imageCount, serialNumber, indiaNotes, noImageSerials) {
  if (imageCount > 0) return 'complete';
  const possiblyExtinct = /possibly extinct|\bextinct\b/i.test(indiaNotes || '');
  if (noImageSerials.has(serialNumber) || possiblyExtinct) return 'no_images_available';
  return 'pending';
}

function resolveNewRowStatus(serialNumber, sigBySerial) {
  const sig = sigBySerial.get(serialNumber) || '';
  return {
    dataStatus: sig === PIPELINE_SIGNATURE ? 'v3_verified' : 'pending_new',
    pipelineSignature: sig,
  };
}

function buildRetainedRow(b, ebirdMaps, imageCountsBySci, noImageSerials, verifiedDate) {
  const ebirdInfo = resolveEbirdVerification(b.v1Name, b.dbScientificName, ebirdMaps, verifiedDate);
  const imageCount = sumCandidateImages([b.dbScientificName, b.v1ScientificName], imageCountsBySci);
  return {
    serial_number: b.serialNumber,
    wiki_list_index: '',
    common_name: b.v1Name,
    scientific_name: b.dbScientificName,
    wiki_scientific_name: b.v1ScientificName,
    ebird_slug: ebirdInfo.ebirdSlug || b.dbSpeciesCode || '',
    order: ebirdInfo.order,
    family: ebirdInfo.family,
    common_group: ebirdInfo.commonGroup,
    wikipedia_url: `https://en.wikipedia.org/wiki/${encodeURIComponent(b.v1Name.replace(/ /g, '_'))}`,
    india_notes: 'retained_from_existing_catalog',
    data_status: b.dataStatus,
    pipeline_signature: b.pipelineSignature || 'legacy-v1-2024',
    has_images: imageCount > 0,
    image_status: computeImageStatus(imageCount, b.serialNumber, '', noImageSerials),
    image_count: imageCount,
    sci_name_verification_status: ebirdInfo.status,
    sci_name_verified_date: ebirdInfo.date,
    sci_name_verification_source: ebirdInfo.source,
  };
}

function buildMasterWikiRow({
  w,
  serialNumber,
  ebirdInfo,
  existingMatch,
  imageCountsBySci,
  noImageSerials,
  sigBySerial,
}) {
  const canonicalSciName = (existingMatch && existingMatch.dbScientificName)
    || ebirdInfo.ebirdScientificName
    || w.wikiScientificName;
  const imageCount = sumCandidateImages([
    w.wikiScientificName,
    canonicalSciName,
    ebirdInfo.ebirdScientificName,
    existingMatch ? existingMatch.v1ScientificName : '',
  ], imageCountsBySci);
  const statusInfo = existingMatch
    ? { dataStatus: existingMatch.dataStatus, pipelineSignature: existingMatch.pipelineSignature || 'legacy-v1-2024' }
    : resolveNewRowStatus(serialNumber, sigBySerial);

  return {
    serial_number: serialNumber,
    wiki_list_index: w.wikiIndex,
    common_name: w.commonName,
    scientific_name: canonicalSciName,
    wiki_scientific_name: w.wikiScientificName,
    ebird_slug: ebirdInfo.ebirdSlug || (existingMatch ? existingMatch.dbSpeciesCode : ''),
    order: ebirdInfo.order,
    family: ebirdInfo.family,
    common_group: ebirdInfo.commonGroup || w.wikiSection,
    wikipedia_url: w.wikipediaUrl,
    india_notes: w.indiaNotes,
    data_status: statusInfo.dataStatus,
    pipeline_signature: statusInfo.pipelineSignature,
    has_images: imageCount > 0,
    image_status: computeImageStatus(imageCount, serialNumber, w.indiaNotes, noImageSerials),
    image_count: imageCount,
    sci_name_verification_status: ebirdInfo.status,
    sci_name_verified_date: ebirdInfo.date,
    sci_name_verification_source: ebirdInfo.source,
  };
}

export function reconcileSpeciesCatalog({
  wikiRows,
  existingBirds,
  ebirdMaps,
  imageCountsBySci,
  noImageSerials = new Set(),
  sigBySerial = new Map(),
  verifiedDate,
}) {
  const indices = indexExistingBirds(existingBirds);
  const matchedSerials = new Set();
  const masterRows = [];
  let nextSerial = existingBirds.reduce((max, b) => Math.max(max, b.serialNumber), 0) + 1;

  for (const w of wikiRows) {
    const ebirdInfo = resolveEbirdVerification(w.commonName, w.wikiScientificName, ebirdMaps, verifiedDate);
    const match = findExistingMatch(w, ebirdInfo, indices);
    const existingMatch = match && !matchedSerials.has(match.serialNumber) ? match : null;
    const serialNumber = existingMatch ? existingMatch.serialNumber : nextSerial;
    if (existingMatch) matchedSerials.add(serialNumber);
    else nextSerial += 1;

    masterRows.push(buildMasterWikiRow({
      w,
      serialNumber,
      ebirdInfo,
      existingMatch,
      imageCountsBySci,
      noImageSerials,
      sigBySerial,
    }));
  }

  for (const b of existingBirds) {
    if (!matchedSerials.has(b.serialNumber)) {
      masterRows.push(buildRetainedRow(b, ebirdMaps, imageCountsBySci, noImageSerials, verifiedDate));
    }
  }

  return masterRows.sort((a, b) => a.serial_number - b.serial_number);
}

async function fetchWikipediaListWikitext(fromFile) {
  if (fromFile) {
    return JSON.parse(await readFile(fromFile, 'utf8')).parse.wikitext['*'];
  }
  const resp = await fetch(WIKI_LIST_API, { headers: { 'User-Agent': USER_AGENT } });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching Wikipedia India list`);
  return (await resp.json()).parse.wikitext['*'];
}

async function main() {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf('--from-file');
  const fromFile = fileIdx !== -1 ? args[fileIdx + 1] : null;
  const imgDirIdx = args.indexOf('--images-dir');
  const imagesDir = imgDirIdx !== -1 ? args[imgDirIdx + 1] : DEFAULT_BIRD_IMAGES_DIR;

  const verifiedDate = new Date().toISOString().split('T')[0];
  const [wikitext, ebirdMaps, catalogState, imageCountsBySci, noImageSerials] = await Promise.all([
    fetchWikipediaListWikitext(fromFile),
    loadEbirdCsv(DEFAULT_EBIRD_CSV_PATH),
    loadExistingCatalogState(),
    loadImageCountsByPrefix(imagesDir),
    loadNoImageSerialSet(DEFAULT_TASK_ERROR_LOG),
  ]);

  const wikiRows = parseWikipediaIndiaListWikitext(wikitext);
  const masterRows = reconcileSpeciesCatalog({
    wikiRows,
    existingBirds: catalogState.existingBirds,
    ebirdMaps,
    imageCountsBySci,
    noImageSerials,
    sigBySerial: catalogState.sigBySerial,
    verifiedDate,
  });

  const csvLines = [
    CSV_COLUMNS.join(','),
    ...masterRows.map((row) => CSV_COLUMNS.map((col) => csvEscape(row[col])).join(',')),
  ];
  await writeFile(MASTER_CSV_PATH, `${csvLines.join('\n')}\n`, 'utf8');

  console.info(`Master species catalog written → ${MASTER_CSV_PATH} (${masterRows.length} species)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
