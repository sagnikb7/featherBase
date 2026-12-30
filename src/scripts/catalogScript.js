import mongoose from 'mongoose';

export function requireMongoURI() {
  const mongoURI = process.env.MONGO_DB;
  if (!mongoURI) {
    console.error('[error] MONGO_DB environment variable is not set.');
    process.exit(1);
  }
  return mongoURI;
}

export async function runCatalogScript(mongoURI, run) {
  try {
    await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 30_000 });
    console.info('MongoDB connected');
    await run();
    await mongoose.disconnect();
  } catch (error) {
    console.error('[fatal]', error);
    await mongoose.disconnect().finally(() => process.exit(1));
  }
}
