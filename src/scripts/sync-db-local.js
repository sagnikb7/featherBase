import path from 'path';
import readline from 'readline';
import { Writable } from 'stream';
import { fileURLToPath } from 'url';
import { mkdir, writeFile } from 'fs/promises';
import mongoose from 'mongoose';
import birdBasicModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';

import {
  DEFAULT_DUMP_ROOT,
  DEFAULT_LOCAL_MONGO_URI,
  assertLoopbackMongoUri,
  loadLocalSnapshotDocs,
  mirrorCollection,
  normalizeDocForMongo,
} from '#utils/localDumpSync.js';

export {
  DEFAULT_LOCAL_MONGO_URI,
  assertLoopbackMongoUri,
  loadLocalSnapshotDocs,
  normalizeDocForMongo,
};

/**
 * Scrubs any MongoDB URI or user:password@host credentials from error messages
 * so connection strings never leak into terminal logs or transcripts.
 */
export function redactMongoSecrets(text) {
  if (!text) return '';
  return String(text)
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi, '[REDACTED_MONGO_URI]')
    .replace(/\/\/([^/@\s]+):([^/@\s]+)@/g, '//[REDACTED_CREDENTIALS]@');
}

/**
 * Prompts for a MongoDB URI on an interactive TTY with character echo muted,
 * keeping the connection string strictly in volatile memory for one run.
 */
function promptHiddenMongoUri() {
  if (!process.stdin.isTTY) {
    return new Promise((resolve, reject) => {
      let data = '';
      process.stdin.setEncoding('utf8');
      process.stdin.on('data', (chunk) => { data += chunk; });
      process.stdin.on('end', () => resolve(data.trim()));
      process.stdin.on('error', reject);
    });
  }

  let muted = false;
  const mutableStdout = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) process.stdout.write(chunk, encoding);
      callback();
    },
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: mutableStdout,
    terminal: true,
  });

  return new Promise((resolve) => {
    process.stdout.write('Enter MongoDB URI (hidden, never saved): ');
    muted = true;
    rl.question('', (answer) => {
      muted = false;
      process.stdout.write('\n');
      rl.close();
      resolve(answer.trim());
    });
  });
}

export function buildDumpManifest(birds, metaDocs, syncedAt = new Date().toISOString()) {
  const serials = birds
    .map((b) => b.serialNumber)
    .filter((n) => Number.isInteger(n))
    .sort((a, b) => a - b);

  return {
    syncedAt,
    birdsCount: birds.length,
    metaCount: metaDocs.length,
    minSerial: serials[0] ?? null,
    maxSerial: serials[serials.length - 1] ?? null,
    v2RecordsCount: birds.filter((b) => Boolean(b.version)).length,
    verifiedRecordsCount: birds.filter((b) => Boolean(b.verification?.scientificName?.verified)).length,
    metaWithEbirdSlugCount: metaDocs.filter((m) => Boolean(m.ebirdSlug)).length,
  };
}

async function writeSnapshotDir(targetDir, birds, metaDocs, manifest) {
  await mkdir(targetDir, { recursive: true });
  await Promise.all([
    writeFile(path.join(targetDir, 'birds.json'), `${JSON.stringify(birds, null, 2)}\n`, 'utf8'),
    writeFile(path.join(targetDir, 'meta.json'), `${JSON.stringify(metaDocs, null, 2)}\n`, 'utf8'),
    writeFile(path.join(targetDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8'),
  ]);
}

export async function syncCollectionsToLocalMongo(
  birds,
  metaDocs,
  {
    localUri = process.env.LOCAL_MONGO_DB?.trim() || DEFAULT_LOCAL_MONGO_URI,
    createConnection = (uri, opts) => mongoose.createConnection(uri, opts).asPromise(),
  } = {},
) {
  assertLoopbackMongoUri(localUri);
  const conn = await createConnection(localUri, { serverSelectionTimeoutMS: 5000 });
  try {
    const [birdsSync, metaSync] = await Promise.all([
      mirrorCollection(conn.db, 'birds', birds),
      mirrorCollection(conn.db, 'meta', metaDocs),
    ]);
    return {
      database: conn.name || conn.db.databaseName,
      birds: birdsSync,
      meta: metaSync,
    };
  } finally {
    await conn.close().catch(() => {});
  }
}

export async function exportCollectionsToLocal({
  dumpRoot = DEFAULT_DUMP_ROOT,
  archiveSnapshot = false,
  now = new Date(),
} = {}) {
  const [birds, metaDocs] = await Promise.all([
    birdBasicModel.get({}, { serialNumber: 1 }),
    metaModel.get({}, { serialNumber: 1 }),
  ]);

  const iso = now.toISOString();
  const manifest = buildDumpManifest(birds, metaDocs, iso);
  const latestDir = path.join(dumpRoot, 'latest');
  await writeSnapshotDir(latestDir, birds, metaDocs, manifest);

  let snapshotDir = null;
  if (archiveSnapshot) {
    const safeStamp = iso.replace(/[:.]/g, '-');
    snapshotDir = path.join(dumpRoot, 'snapshots', `dump-${safeStamp}`);
    await writeSnapshotDir(snapshotDir, birds, metaDocs, manifest);
  }

  return { latestDir, snapshotDir, manifest, birds, metaDocs };
}

async function resolveEphemeralUri(args) {
  if (args.includes('--prompt-uri')) {
    const prompted = await promptHiddenMongoUri();
    if (!prompted) throw new Error('No MongoDB URI entered.');
    return prompted;
  }
  const envUri = process.env.MONGO_DB?.trim();
  if (!envUri) {
    throw new Error(
      'MONGO_DB is not set. Run `pnpm db:dump --prompt-uri` in your terminal for a hidden one-time prompt.',
    );
  }
  return envUri;
}

async function main() {
  const args = process.argv.slice(2);
  const archiveSnapshot = args.includes('--archive');
  const fromLocalDump = args.includes('--from-local-dump');
  const skipLocalMongo = args.includes('--skip-local-mongo');
  let uri = '';

  try {
    let birds;
    let metaDocs;
    let manifest;

    if (fromLocalDump) {
      const loaded = await loadLocalSnapshotDocs();
      birds = loaded.birds;
      metaDocs = loaded.metaDocs;
      manifest = buildDumpManifest(birds, metaDocs);
      console.info(`Loaded local dump ← ${path.relative(process.cwd(), loaded.latestDir)}`);
    } else {
      uri = await resolveEphemeralUri(args);
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 30_000 });
      uri = ''; // Clear reference from local variable immediately after connecting

      const exported = await exportCollectionsToLocal({ archiveSnapshot });
      birds = exported.birds;
      metaDocs = exported.metaDocs;
      manifest = exported.manifest;

      console.info(`Local dump synced → ${path.relative(process.cwd(), exported.latestDir)}`);
      if (exported.snapshotDir) {
        console.info(`Archived snapshot → ${path.relative(process.cwd(), exported.snapshotDir)}`);
      }
    }

    if (!skipLocalMongo) {
      const localMongoSummary = await syncCollectionsToLocalMongo(birds, metaDocs);
      manifest = { ...manifest, localMongo: localMongoSummary };
      console.info(
        `Local MongoDB synced → ${localMongoSummary.database} `
        + `(birds: ${localMongoSummary.birds.totalInLocal}, meta: ${localMongoSummary.meta.totalInLocal})`,
      );
    }

    console.info(JSON.stringify(manifest, null, 2));
  } catch (err) {
    uri = '';
    console.error(`[sync-db-local error] ${redactMongoSecrets(err?.message || err)}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
