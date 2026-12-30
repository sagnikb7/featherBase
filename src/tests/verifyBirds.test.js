import assert from 'node:assert/strict';
import { test } from 'node:test';
import birdModel from '#models/birdBasicModel.js';
import { processBird } from '../scripts/verify-birds.js';

const bird = {
  serialNumber: 24,
  name: 'Osprey',
  scientificName: 'Fixture synonym',
  order: 'Fixture order',
  family: 'Fixture family',
  commonGroup: '',
  verification: { scientificName: { verified: true, date: '2025-01-01' } },
};
const csvRow = {
  scientificName: 'Pandion haliaetus',
  commonName: 'Osprey',
  category: 'species',
  speciesCode: 'osprey',
  order: 'Accipitriformes',
  familySciName: 'Pandionidae',
  familyComName: 'Ospreys',
};

test('matches by common name and patches taxonomy without overwriting a mismatched order', async (t) => {
  const update = t.mock.method(birdModel, 'update', async () => {});
  const commonNames = new Map([['osprey', csvRow]]);
  const entry = await processBird(bird, new Map(), commonNames);

  assert.equal(entry.matchMethod, 'commonName');
  assert.equal(update.mock.callCount(), 1);
  const [filter, { $set }] = update.mock.calls[0].arguments;
  assert.deepEqual(filter, { serialNumber: 24 });
  assert.equal($set.scientificName, csvRow.scientificName);
  assert.equal($set.speciesCode, csvRow.speciesCode);
  assert.equal($set.family, csvRow.familySciName);
  assert.equal($set.commonGroup, csvRow.familyComName);
  assert.equal($set.order, undefined);
  assert.equal($set.verification, undefined);
  assert.equal($set['verification.scientificName'], undefined);
  assert.equal($set['verification.order'].verified, false);
  assert.deepEqual($set['verification.order'].mismatch, { db: bird.order, csv: csvRow.order });
  assert.equal($set['verification.family'].verified, true);
  assert.equal($set['verification.commonGroup'].verified, true);
});

test('leaves a bird without a species match untouched', async (t) => {
  const update = t.mock.method(birdModel, 'update', async () => {});
  const commonNames = new Map([['osprey', { ...csvRow, category: 'subspecies' }]]);
  const entry = await processBird(bird, new Map(), commonNames);

  assert.equal(entry.matchMethod, 'failed');
  assert.equal(update.mock.callCount(), 0);
});
