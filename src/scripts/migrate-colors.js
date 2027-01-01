import mongoose from 'mongoose';
import birdModel from '#models/birdBasicModel.js';
import config from '#config';

export function normalizeColors(raw) {
  if (Array.isArray(raw)) {
    const out = [];
    for (const item of raw) {
      out.push(...normalizeColors(item));
    }
    return [...new Set(out)];
  }
  if (typeof raw !== 'string') return [];

  const cleaned = raw
    .replace(/\([^)]*\)/g, '') // strip parenthetical qualifiers like (bill), (male)
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const parts = cleaned
    .split(/\s*(?:,|\/|\band\b|&)\s*/i)
    .map((part) => part.replace(/^and\s+/i, '').trim().toLowerCase())
    .filter(Boolean);

  return [...new Set(parts)];
}

async function run() {
  const dryRun = process.argv.includes('--dry-run');
  const uri = config.get('database').mongo;
  if (!uri) {
    throw new Error('MONGO_DB is required in .env');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 30_000 });
  console.info(`Connected to MongoDB (${dryRun ? 'dry-run' : 'write'})`);

  const collection = birdModel.model.collection;
  const cursor = collection.find({}, { projection: { _id: 1, serialNumber: 1, colors: 1 } });

  let scanned = 0;
  let updated = 0;
  const ops = [];

  for await (const doc of cursor) {
    scanned += 1;
    const normalized = normalizeColors(doc.colors);
    const alreadySame = Array.isArray(doc.colors)
      && doc.colors.length === normalized.length
      && doc.colors.every((v, i) => v === normalized[i]);

    if (!alreadySame) {
      updated += 1;
      if (updated <= 10) {
        console.info(`  [#${doc.serialNumber}]`, JSON.stringify(doc.colors), '→', JSON.stringify(normalized));
      }
      if (!dryRun) {
        ops.push({
          updateOne: {
            filter: { _id: doc._id },
            update: { $set: { colors: normalized } },
          },
        });
      }
    }
  }

  if (!dryRun && ops.length) {
    await collection.bulkWrite(ops);
  }

  console.info(`Scanned: ${scanned}, ${dryRun ? 'Would update' : 'Updated'}: ${updated}`);
  await mongoose.disconnect();
}

const isMain = process.argv[1]?.endsWith('migrate-colors.js');
if (isMain) {
  run().catch((err) => {
    console.error('[fatal]', err);
    process.exit(1);
  });
}
