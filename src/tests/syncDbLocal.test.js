import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import birdModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';
import {
  assertLoopbackMongoUri,
  buildDumpManifest,
  exportCollectionsToLocal,
  normalizeDocForMongo,
  redactMongoSecrets,
  syncCollectionsToLocalMongo,
} from '../scripts/sync-db-local.js';
import { reconcileDbFromLocalDump } from '../utils/localDumpSync.js';

describe('sync-db-local zero-retention dump', () => {
  it('redacts mongodb:// and mongodb+srv:// credentials from error strings', () => {
    const raw = [
      'Failed connecting to ',
      'mongodb+srv://admin:s3cr3tPass!@cluster0.example.mongodb.net/featherBase?retryWrites=true',
    ].join('');
    const scrubbed = redactMongoSecrets(raw);

    assert.doesNotMatch(scrubbed, /s3cr3tPass|admin|cluster0\.example/);
    assert.match(scrubbed, /\[REDACTED_MONGO_URI\]/);
  });

  it('writes deterministic latest and archived snapshots with zero URI fields in manifest', async (t) => {
    const fixtureBirds = [
      {
        serialNumber: 1,
        name: 'Fulvous whistling duck',
        scientificName: 'Dendrocygna bicolor',
        version: '2026.04',
        verification: { scientificName: { verified: true, date: '2026-04-23', source: 'eBird' } },
      },
      {
        serialNumber: 11,
        name: 'Tundra swan',
        scientificName: 'Cygnus columbianus',
      },
    ];
    const fixtureMeta = [
      { serialNumber: 1, ebirdSlug: 'fuwduc', images: [{ file: 'fuwduc-1.jpg', tags: ['adult'] }] },
    ];

    t.mock.method(birdModel, 'get', async () => fixtureBirds);
    t.mock.method(metaModel, 'get', async () => fixtureMeta);

    const tempRoot = await mkdtemp(path.join(tmpdir(), 'fb-dump-'));
    try {
      const fixedNow = new Date('2026-12-31T00:00:00.000Z');
      const { latestDir, snapshotDir, manifest } = await exportCollectionsToLocal({
        dumpRoot: tempRoot,
        archiveSnapshot: true,
        now: fixedNow,
      });

      assert.deepEqual(manifest, buildDumpManifest(fixtureBirds, fixtureMeta, '2026-12-31T00:00:00.000Z'));
      assert.equal(manifest.birdsCount, 2);
      assert.equal(manifest.metaCount, 1);
      assert.equal(manifest.v2RecordsCount, 1);
      assert.equal(manifest.verifiedRecordsCount, 1);
      assert.equal(manifest.metaWithEbirdSlugCount, 1);
      assert.equal('uri' in manifest, false);

      const savedBirds = JSON.parse(await readFile(path.join(latestDir, 'birds.json'), 'utf8'));
      const savedMeta = JSON.parse(await readFile(path.join(snapshotDir, 'meta.json'), 'utf8'));
      assert.equal(savedBirds.length, 2);
      assert.equal(savedMeta[0].ebirdSlug, 'fuwduc');
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });

  it('guards local Mongo sync strictly to loopback URIs with a database name', () => {
    assert.equal(
      assertLoopbackMongoUri('mongodb://localhost:27017/featherBase'),
      'mongodb://localhost:27017/featherBase',
    );
    assert.equal(
      assertLoopbackMongoUri('mongodb://127.0.0.1:27017/featherBase'),
      'mongodb://127.0.0.1:27017/featherBase',
    );
    assert.throws(
      () => assertLoopbackMongoUri('mongodb+srv://cluster0.example.mongodb.net/featherBase'),
      /Refusing non-local protocol/,
    );
    assert.throws(
      () => assertLoopbackMongoUri('mongodb://10.0.0.8:27017/featherBase'),
      /Refusing non-loopback host/,
    );
    assert.throws(
      () => assertLoopbackMongoUri('mongodb://localhost:27017/'),
      /must include a database name/,
    );
  });

  it('normalizes JSON snapshot _id and timestamps and mirrors collections to local Mongo', async () => {
    const normalized = normalizeDocForMongo({
      _id: '6670635583c0c26e5d308ba5',
      serialNumber: 1,
      created_at: '2024-06-17T16:24:53.736Z',
      updated_at: '2026-12-30T22:43:49.160Z',
    });
    assert.equal(typeof normalized._id, 'object');
    assert.equal(String(normalized._id), '6670635583c0c26e5d308ba5');
    assert.equal(normalized.created_at instanceof Date, true);
    assert.equal(normalized.updated_at instanceof Date, true);

    const store = { birds: [], meta: [] };
    let closed = false;
    const fakeConn = {
      name: 'featherBase',
      db: {
        databaseName: 'featherBase',
        collection(name) {
          return {
            async bulkWrite(ops) {
              store[name] = ops.map((op) => op.replaceOne.replacement);
            },
            async deleteMany() {
              return { deletedCount: 1 };
            },
            async countDocuments() {
              return store[name].length;
            },
          };
        },
      },
      async close() {
        closed = true;
      },
    };

    const summary = await syncCollectionsToLocalMongo(
      [{ _id: '6670635583c0c26e5d308ba5', serialNumber: 1, name: 'Fulvous Whistling Duck' }],
      [{ _id: '6670635583c0c26e5d308ba6', serialNumber: 1, images: [] }],
      {
        localUri: 'mongodb://localhost:27017/featherBase',
        createConnection: async () => fakeConn,
      },
    );

    assert.equal(closed, true);
    assert.equal(summary.database, 'featherBase');
    assert.equal(summary.birds.totalInLocal, 1);
    assert.equal(summary.birds.removedStale, 1);
    assert.equal(summary.meta.totalInLocal, 1);
  });

  it('skips Docker/local reconciliation when sync_state matches manifest and syncs when stale', async (t) => {
    t.mock.method(birdModel, 'get', async () => [{ _id: '6670635583c0c26e5d308ba5', serialNumber: 1, name: 'Duck' }]);
    t.mock.method(metaModel, 'get', async () => [{ _id: '6670635583c0c26e5d308ba6', serialNumber: 1, images: [] }]);

    const tempRoot = await mkdtemp(path.join(tmpdir(), 'fb-reconcile-'));
    try {
      const fixedNow = new Date('2027-01-02T00:00:00.000Z');
      await exportCollectionsToLocal({ dumpRoot: tempRoot, now: fixedNow });

      let syncStamp = null;
      let bulkWrites = 0;
      const fakeDb = {
        collection(name) {
          if (name === 'sync_state') {
            return {
              async findOne() { return syncStamp; },
              async replaceOne(_filter, doc) { syncStamp = doc; },
            };
          }
          return {
            async bulkWrite() { bulkWrites += 1; },
            async deleteMany() { return { deletedCount: 0 }; },
            async countDocuments() { return 1; },
          };
        },
      };

      const first = await reconcileDbFromLocalDump(fakeDb, 'mongodb://mongo:27017/featherBase', { dumpRoot: tempRoot });
      assert.equal(first.synced, true);
      assert.equal(bulkWrites, 2);

      const second = await reconcileDbFromLocalDump(
        fakeDb,
        'mongodb://mongo:27017/featherBase',
        { dumpRoot: tempRoot },
      );
      assert.equal(second.synced, false);
      assert.equal(second.reason, 'up_to_date');
      assert.equal(bulkWrites, 2);
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });
});
