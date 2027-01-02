import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_SOURCE = path.join(ROOT_DIR, 'data/avicommons/2026.json');
const DEFAULT_BIRDS = path.join(ROOT_DIR, 'data/local-dump/latest/birds.json');
const DEFAULT_OUT = path.join(ROOT_DIR, 'web/src/data/avicommons-lean.json');

// Explicit taxonomic overrides where FeatherBase lacks a speciesCode or uses a pre-split name.
// #248 Lesser Sand Plover (Charadrius mongolus): record explicitly distinguishes itself from
// Tibetan Sand Plover (Anarhynchus atrifrons), matching eBird/Clements lessap2 (Anarhynchus mongolus).
const SERIAL_CODE_OVERRIDES = new Map([
  [248, 'lessap2'],
]);

function parseArgs(argv) {
  const args = {
    source: DEFAULT_SOURCE,
    birds: DEFAULT_BIRDS,
    out: DEFAULT_OUT,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (flag === '--source' && value) {
      args.source = path.resolve(value);
      i += 1;
    } else if (flag === '--birds' && value) {
      args.birds = path.resolve(value);
      i += 1;
    } else if (flag === '--out' && value) {
      args.out = path.resolve(value);
      i += 1;
    }
  }

  return args;
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function buildIndexes(entries) {
  const byCode = new Map();
  const bySciName = new Map();

  for (const entry of entries) {
    const code = normalizeText(entry?.code);
    const sciName = normalizeText(entry?.sciName);
    if (code && !byCode.has(code)) byCode.set(code, entry);
    if (sciName && !bySciName.has(sciName)) bySciName.set(sciName, entry);
  }

  return { byCode, bySciName };
}

function resolveAviCommonsMatch(bird, indexes) {
  const overrideCode = SERIAL_CODE_OVERRIDES.get(bird.serialNumber);
  if (overrideCode) {
    const hit = indexes.byCode.get(overrideCode);
    if (hit) return { entry: hit, method: 'override' };
  }

  const code = normalizeText(bird.speciesCode);
  if (code) {
    const hit = indexes.byCode.get(code);
    if (hit) return { entry: hit, method: 'speciesCode' };
  }

  const sciName = normalizeText(bird.scientificName);
  if (sciName) {
    const hit = indexes.bySciName.get(sciName);
    if (hit) return { entry: hit, method: 'scientificName' };
  }

  return { entry: null, method: null };
}

function main() {
  const { source, birds: birdsPath, out } = parseArgs(process.argv.slice(2));
  const aviEntries = JSON.parse(fs.readFileSync(source, 'utf8'));
  const birds = JSON.parse(fs.readFileSync(birdsPath, 'utf8'));
  const indexes = buildIndexes(aviEntries);

  const sortedBirds = [...birds].sort((a, b) => a.serialNumber - b.serialNumber);
  const lean = {};
  const counts = { speciesCode: 0, scientificName: 0, override: 0 };
  const unmatched = [];

  for (const bird of sortedBirds) {
    const { entry, method } = resolveAviCommonsMatch(bird, indexes);
    if (!entry) {
      unmatched.push({
        serialNumber: bird.serialNumber,
        speciesCode: bird.speciesCode ?? null,
        name: bird.name,
        scientificName: bird.scientificName,
      });
      continue;
    }

    counts[method] += 1;
    lean[String(bird.serialNumber)] = [
      entry.code,
      String(entry.key),
      entry.by ?? '',
      entry.license ?? '',
    ];
  }

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(lean)}\n`, 'utf8');

  const matchedTotal = counts.speciesCode + counts.scientificName + counts.override;
  console.info(`Generated ${out}`);
  console.info(
    `Matched ${matchedTotal}/${sortedBirds.length} `
      + `(speciesCode: ${counts.speciesCode}, scientificName: ${counts.scientificName}, override: ${counts.override})`,
  );
  if (unmatched.length) {
    console.info(`Unmatched (${unmatched.length}):`);
    for (const item of unmatched) {
      console.info(
        `  #${item.serialNumber} ${item.name} (${item.scientificName}) [${item.speciesCode ?? 'no code'}]`,
      );
    }
  }
}

main();
