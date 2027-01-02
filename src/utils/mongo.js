import mongoose from 'mongoose';
import config from '#config';
import lgr from '#logger';
import { reconcileDbFromLocalDump } from '#utils/localDumpSync.js';
import { clearBirdCache } from '#services/birdService.js';

const logger = lgr('mongo init');

const connectToDatabase = () => {
  const mongoURI = config.get('database').mongo;

  mongoose.connect(mongoURI, {
    serverSelectionTimeoutMS: 30 * 1000,
  });

  const db = mongoose.connection;

  db.on('error', (err) => logger.error(`❌ MongoDB connection error: ${err}`));
  db.once('open', async () => {
    logger.info('🍃 MongoDB connected');
    if (config.get('autoSyncLocalDump')) {
      try {
        const res = await reconcileDbFromLocalDump(db.db, mongoURI);
        if (res.synced) {
          clearBirdCache();
          logger.info(
            `📦 Reconciled MongoDB from local dump (${res.syncedAt}: `
            + `${res.birds.totalInLocal} birds, ${res.meta.totalInLocal} meta)`,
          );
        } else {
          logger.info(`📦 Local dump check (${res.reason}${res.syncedAt ? `: ${res.syncedAt}` : ''})`);
        }
      } catch (err) {
        logger.error(`⚠️ Local dump auto-sync skipped: ${err.message}`);
      }
    }
  });
  return db;
};

export { connectToDatabase };
