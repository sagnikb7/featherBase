// Mounted into the mongo:7 container at /docker-entrypoint-initdb.d (see docker-compose.yml).
// Runs automatically in mongosh only when the mongo_data volume is initialized empty.
// Converts 24-hex _id strings to ObjectId and ISO date strings to Date to match Atlas.
const fs = require('fs');

const targetDb = db.getSiblingDB(process.env.MONGO_INITDB_DATABASE || 'featherBase');
const HEX_24 = /^[0-9a-fA-F]{24}$/;
const ISO_TS_KEYS = ['created_at', 'updated_at', 'createdAt', 'updatedAt', 'lastSyncedAt'];

function normalizeDoc(raw) {
  const doc = Object.assign({}, raw);
  if (typeof doc._id === 'string' && HEX_24.test(doc._id)) {
    doc._id = new ObjectId(doc._id);
  }
  for (const key of ISO_TS_KEYS) {
    if (typeof doc[key] === 'string') {
      const parsed = new Date(doc[key]);
      if (!Number.isNaN(parsed.getTime())) {
        doc[key] = parsed;
      }
    }
  }
  return doc;
}

function seedCollection(name, filePath) {
  if (!fs.existsSync(filePath)) {
    print(`[seed] WARN: ${filePath} not found — skipping ${name}. Run 'pnpm db:sync-local' first.`);
    return;
  }
  const rawDocs = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!Array.isArray(rawDocs) || rawDocs.length === 0) {
    print(`[seed] INFO: ${filePath} is empty — skipping ${name}.`);
    return;
  }
  const docs = rawDocs.map(normalizeDoc);
  const res = targetDb.getCollection(name).insertMany(docs, { ordered: false });
  print(`[seed] Seeded ${Object.keys(res.insertedIds).length} documents into ${targetDb.getName()}.${name}`);
}

seedCollection('birds', '/seed/birds.json');
seedCollection('meta', '/seed/meta.json');

if (fs.existsSync('/seed/manifest.json')) {
  const manifest = JSON.parse(fs.readFileSync('/seed/manifest.json', 'utf8'));
  targetDb.getCollection('sync_state').replaceOne(
    { _id: 'local_dump' },
    {
      _id: 'local_dump',
      syncedAt: manifest.syncedAt,
      birdsCount: manifest.birdsCount,
      metaCount: manifest.metaCount,
      reconciledAt: new Date().toISOString(),
    },
    { upsert: true },
  );
}
