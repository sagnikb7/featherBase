import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import birdModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';
import {
  buildDumpManifest,
  exportCollectionsToLocal,
  redactMongoSecrets,
} from '../scripts/sync-db-local.js';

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
});
