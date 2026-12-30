import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { runCatalogScript } from '../scripts/catalogScript.js';

test('runs the catalog task after connecting and disconnects when it finishes', async (t) => {
  const events = [];
  t.mock.method(console, 'info', () => {});
  const connect = t.mock.method(mongoose, 'connect', async () => events.push('connect'));
  t.mock.method(mongoose, 'disconnect', async () => events.push('disconnect'));

  const fixtureURI = 'mongodb://fixture.invalid/catalog';
  await runCatalogScript(fixtureURI, async () => events.push('task'));

  assert.deepEqual(events, ['connect', 'task', 'disconnect']);
  assert.deepEqual(connect.mock.calls[0].arguments, [fixtureURI, { serverSelectionTimeoutMS: 30_000 }]);
});
