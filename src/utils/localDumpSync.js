import path from 'node:path';
import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';

export const DEFAULT_DUMP_ROOT = path.join(process.cwd(), 'data/local-dump');
export const DEFAULT_LOCAL_MONGO_URI = 'mongodb://127.0.0.1:27017/featherBase';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const DOCKER_ALLOWED_HOSTS = new Set([...LOOPBACK_HOSTS, 'mongo']);

export function assertLoopbackMongoUri(localUri, { allowDockerHost = false } = {}) {
  let parsed;
  try {
    parsed = new URL(localUri);
  } catch {
    throw new Error('Invalid LOCAL_MONGO_DB URI.');
  }
  if (parsed.protocol !== 'mongodb:') {
    throw new Error(`Refusing non-local protocol "${parsed.protocol}" for local Mongo sync.`);
  }
  const hostname = parsed.hostname.toLowerCase();
  const allowed = allowDockerHost ? DOCKER_ALLOWED_HOSTS : LOOPBACK_HOSTS;
  if (!allowed.has(hostname)) {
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
  for (const tsKey of ['created_at', 'updated_at', 'createdAt', 'updatedAt']) {
    if (typeof copy[tsKey] === 'string') {
      const parsed = new Date(copy[tsKey]);
      if (!Number.isNaN(parsed.getTime())) copy[tsKey] = parsed;
    }
  }
  return copy;
}

export async function mirrorCollection(db, collectionName, rawDocs) {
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

export async function loadLocalSnapshotDocs(dumpRoot = DEFAULT_DUMP_ROOT) {
  const latestDir = path.join(dumpRoot, 'latest');
  const [birdsRaw, metaRaw, manifestRaw] = await Promise.all([
    readFile(path.join(latestDir, 'birds.json'), 'utf8'),
    readFile(path.join(latestDir, 'meta.json'), 'utf8'),
    readFile(path.join(latestDir, 'manifest.json'), 'utf8').catch(() => null),
  ]);
  return {
    latestDir,
    birds: JSON.parse(birdsRaw),
    metaDocs: JSON.parse(metaRaw),
    manifest: manifestRaw ? JSON.parse(manifestRaw) : null,
  };
}

export async function reconcileDbFromLocalDump(
  db,
  mongoUri,
  { dumpRoot = DEFAULT_DUMP_ROOT, force = false } = {},
) {
  assertLoopbackMongoUri(mongoUri, { allowDockerHost: true });
  const latestDir = path.join(dumpRoot, 'latest');

  let manifest = null;
  try {
    const rawManifest = await readFile(path.join(latestDir, 'manifest.json'), 'utf8');
    manifest = JSON.parse(rawManifest);
  } catch (err) {
    if (err.code === 'ENOENT') return { synced: false, reason: 'missing_manifest' };
    throw err;
  }

  const syncStateCol = db.collection('sync_state');
  if (!force && manifest?.syncedAt) {
    const existing = await syncStateCol.findOne({ _id: 'local_dump' });
    if (
      existing?.syncedAt === manifest.syncedAt
      && existing?.birdsCount === manifest.birdsCount
      && existing?.metaCount === manifest.metaCount
    ) {
      return { synced: false, reason: 'up_to_date', syncedAt: manifest.syncedAt };
    }
  }

  const { birds, metaDocs } = await loadLocalSnapshotDocs(dumpRoot);
  const [birdsSync, metaSync] = await Promise.all([
    mirrorCollection(db, 'birds', birds),
    mirrorCollection(db, 'meta', metaDocs),
  ]);

  const stamp = {
    _id: 'local_dump',
    syncedAt: manifest?.syncedAt || new Date().toISOString(),
    birdsCount: birdsSync.totalInLocal,
    metaCount: metaSync.totalInLocal,
    reconciledAt: new Date().toISOString(),
  };
  await syncStateCol.replaceOne({ _id: 'local_dump' }, stamp, { upsert: true });

  return {
    synced: true,
    syncedAt: stamp.syncedAt,
    birds: birdsSync,
    meta: metaSync,
  };
}
