import path from 'path';
import { existsSync } from 'fs';
import { readFile } from 'fs/promises';

export const DEFAULT_EBIRD_CSV_PATH = path.join(process.cwd(), 'DataCollector/ebird.csv');

/**
 * Splits a single CSV line into fields, handling RFC-4180 quoted fields
 * that may contain commas (e.g. "Ducks, Geese, and Waterfowl").
 */
export function splitCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

export async function readCsvObjects(filePath) {
  if (!existsSync(filePath)) return [];
  const raw = await readFile(filePath, 'utf8');
  const lines = raw.split('\n').filter((l) => l.trim());
  if (lines.length <= 1) return [];
  const headers = splitCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = splitCsvLine(line);
    return Object.fromEntries(headers.map((h, idx) => [h, vals[idx] ?? '']));
  });
}

export function normalizeCommonNameKey(name) {
  return (name || '')
    .toLowerCase()
    .replace(/[-–—]/g, ' ')
    .replace(/['’]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildColumnIndices(headers) {
  const idxOf = (col) => {
    const idx = headers.indexOf(col);
    if (idx === -1) throw new Error(`CSV missing expected column: ${col}`);
    return idx;
  };
  return {
    scientificName: idxOf('SCIENTIFIC_NAME'),
    commonName: idxOf('COMMON_NAME'),
    speciesCode: idxOf('SPECIES_CODE'),
    category: idxOf('CATEGORY'),
    order: idxOf('ORDER'),
    familyComName: idxOf('FAMILY_COM_NAME'),
    familySciName: idxOf('FAMILY_SCI_NAME'),
  };
}

function indexEbirdRow(row, maps) {
  if (row.scientificName) {
    maps.scientificNameMap.set(row.scientificName.toLowerCase(), row);
  }
  if (row.speciesCode) {
    maps.speciesCodeMap.set(row.speciesCode.toLowerCase(), row);
  }
  if (row.commonName && row.category === 'species') {
    maps.commonNameMap.set(row.commonName.toLowerCase(), row);
    maps.normalizedCommonNameMap.set(normalizeCommonNameKey(row.commonName), row);
  }
}

export async function loadEbirdCsv(csvPath = DEFAULT_EBIRD_CSV_PATH) {
  const raw = await readFile(csvPath, 'utf8');
  const lines = raw.split('\n').filter((l) => l.trim());
  const headers = splitCsvLine(lines[0]);
  const col = buildColumnIndices(headers);

  const maps = {
    scientificNameMap: new Map(),
    commonNameMap: new Map(),
    normalizedCommonNameMap: new Map(),
    speciesCodeMap: new Map(),
  };

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < headers.length) continue;

    indexEbirdRow({
      scientificName: cols[col.scientificName],
      commonName: cols[col.commonName],
      speciesCode: cols[col.speciesCode],
      category: cols[col.category],
      order: cols[col.order],
      familyComName: cols[col.familyComName],
      familySciName: cols[col.familySciName],
    }, maps);
  }

  return maps;
}
