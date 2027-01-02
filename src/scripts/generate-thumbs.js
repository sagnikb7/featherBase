import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_META_PATH = path.resolve(process.cwd(), 'data/local-dump/latest/meta.json');
const DEFAULT_IMAGES_DIR = path.resolve(process.cwd(), '../birdImages/assets/images/optimised_birds');
const DEFAULT_OUT_DIR = path.resolve(process.cwd(), '../birdImages/assets/images/thumbs');

function parseSerialSet(spec) {
  const set = new Set();
  for (const part of String(spec).split(',')) {
    const token = part.trim();
    if (!token) continue;
    const range = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (start > end) {
        throw new Error(`Invalid serial range "${token}": start > end`);
      }
      for (let i = start; i <= end; i += 1) {
        set.add(i);
      }
    } else if (/^\d+$/.test(token)) {
      set.add(Number(token));
    } else {
      throw new Error(`Invalid serial token "${token}"`);
    }
  }
  return set;
}

function parseArgs(argv) {
  const opts = {
    metaPath: DEFAULT_META_PATH,
    imagesDir: DEFAULT_IMAGES_DIR,
    outDir: DEFAULT_OUT_DIR,
    serials: null,
    force: false,
    dryRun: false,
    width: 144,
    quality: 72,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--force') {
      opts.force = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--serials' && argv[i + 1]) {
      opts.serials = parseSerialSet(argv[i + 1]);
      i += 1;
    } else if (arg === '--meta' && argv[i + 1]) {
      opts.metaPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--images-dir' && argv[i + 1]) {
      opts.imagesDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--out-dir' && argv[i + 1]) {
      opts.outDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.info(
        'Usage: node src/scripts/generate-thumbs.js [--serials "601-610,197"] [--force] [--dry-run]',
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (!fs.existsSync(opts.metaPath)) {
    throw new Error(
      `Meta dump not found at ${opts.metaPath}. Run "pnpm db:sync-local" first.`,
    );
  }
  if (!fs.existsSync(opts.imagesDir)) {
    throw new Error(`Bird images directory not found at ${opts.imagesDir}.`);
  }

  const metas = JSON.parse(fs.readFileSync(opts.metaPath, 'utf8'));
  const targets = metas
    .filter((m) => m?.serialNumber && Array.isArray(m.images) && m.images[0]?.file)
    .filter((m) => !opts.serials || opts.serials.has(Number(m.serialNumber)))
    .sort((a, b) => Number(a.serialNumber) - Number(b.serialNumber));

  if (!opts.dryRun) {
    fs.mkdirSync(opts.outDir, { recursive: true });
  }

  let generated = 0;
  let skipped = 0;
  let missingSource = 0;
  let totalBytes = 0;
  const missingList = [];

  for (const meta of targets) {
    const serial = Number(meta.serialNumber);
    const srcFile = meta.images[0].file;
    const srcPath = path.join(opts.imagesDir, srcFile);
    const outPath = path.join(opts.outDir, `${serial}.webp`);

    if (!fs.existsSync(srcPath)) {
      missingSource += 1;
      missingList.push({ serial, file: srcFile });
      continue;
    }

    if (!opts.force && fs.existsSync(outPath)) {
      skipped += 1;
      totalBytes += fs.statSync(outPath).size;
      continue;
    }

    if (opts.dryRun) {
      generated += 1;
      continue;
    }

    // System `cwebp` CLI (`brew install webp`), invoked by the
    // collect-bird-images / bird-data-pipeline agent workflow (`pnpm thumbs:generate`).
    execFileSync('cwebp', [
      '-quiet',
      '-q',
      String(opts.quality),
      '-m',
      '6',
      '-resize',
      String(opts.width),
      '0',
      srcPath,
      '-o',
      outPath,
    ]);
    generated += 1;
    totalBytes += fs.statSync(outPath).size;
  }

  const countWithSize = opts.dryRun ? 0 : generated + skipped;
  const summary = {
    mode: opts.dryRun ? 'dry-run' : 'write',
    targets: targets.length,
    generated,
    skipped,
    missingSource,
    totalKB: countWithSize > 0 ? Number((totalBytes / 1024).toFixed(1)) : 0,
    totalMB: countWithSize > 0 ? Number((totalBytes / 1024 / 1024).toFixed(2)) : 0,
    avgKB: countWithSize > 0 ? Number((totalBytes / countWithSize / 1024).toFixed(2)) : 0,
  };

  console.info(JSON.stringify(summary, null, 2));
  if (missingList.length > 0) {
    console.error('Missing source images:', missingList);
    process.exitCode = 1;
  }
}

main();
