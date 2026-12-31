import path from 'path';
import readline from 'readline';
import { Writable } from 'stream';
import { fileURLToPath } from 'url';
import { mkdir, readFile, writeFile } from 'fs/promises';
import mongoose from 'mongoose';
import birdBasicModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';

const DEFAULT_DUMP_ROOT = path.join(process.cwd(), 'data/local-dump');
export const DEFAULT_LOCAL_MONGO_URI = 'mongodb://127.0.0.1:27017/featherBase';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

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

export function assertLoopbackMongoUri(localUri) {
  let parsed;
  try {
    parsed = new URL(localUri);
  } catch {
    throw new Error('Invalid LOCAL_MONGO_DB URI.');
  }
  if (parsed.protocol !== 'mongodb:') {
    throw new Error(`Refusing non-local protocol "${parsed.protocol}" for local Mongo sync.`);
  }
  if (!LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Refusing non-loopback host "${parsed.hostname}" for local Mongo sync.`);
  }
  const dbName = parsed.pathname.replace(/^\/+/, '').split('/')[0];
  if (!dbName) {
    throw new Error('Local Mongo URI must include a database name (e.g. mongodb://localhost:27017/featherBase).');
  }
  return localUri;
}

export function normalizeDocForMongo(doc) {
  const copy = { ...doc };
  if (typeof copy._id === 'string' && mongoose.isValidObjectId(copy._id)) {
    copy._id = new mongoose.Types.ObjectId(copy._id);
  }
  for (const tsKey of ['created_at', 'updated_at']) {
    if (typeof copy[tsKey] === 'string') {
      const parsed = new Date(copy[tsKey]);
      if (!Number.isNaN(parsed.getTime())) copy[tsKey] = parsed;
    }
  }
  return copy;
}

async function mirrorCollection(db, collectionName, rawDocs) {
  const docs = rawDocs.map(normalizeDocForMongo);
  const collection = db.collection(collectionName);
  if (docs.length === 0) {
    return { upsertedOrMatched: 0, removedStale: 0, totalInLocal: await collection.countDocuments() };
  }

  const ops = docs.map((doc) => ({
    replaceOne: {
      filter: doc._id ? { _id: doc._id } : { serialNumber: doc.serialNumber },
      replacement: doc,
      upsert: true,
    },
  }));
  await collection.bulkWrite(ops, { ordered: false });

  const ids = docs.map((d) => d._id).filter(Boolean);
  let removedStale = 0;
  if (ids.length === docs.length) {
    const delRes = await collection.deleteMany({ _id: { $nin: ids } });
    removedStale = delRes.deletedCount ?? 0;
  }

  const totalInLocal = await collection.countDocuments();
  return { upsertedOrMatched: docs.length, removedStale, totalInLocal };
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

export async function loadLocalSnapshotDocs(dumpRoot = DEFAULT_DUMP_ROOT) {
  const latestDir = path.join(dumpRoot, 'latest');
  const [birdsRaw, metaRaw] = await Promise.all([
    readFile(path.join(latestDir, 'birds.json'), 'utf8'),
    readFile(path.join(latestDir, 'meta.json'), 'utf8'),
  ]);
  return {
    latestDir,
    birds: JSON.parse(birdsRaw),
    metaDocs: JSON.parse(metaRaw),
  };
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
