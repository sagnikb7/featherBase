import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCatalogNumbers } from '../scripts/catalogNumbers.js';

test('parses inclusive ranges and sorts unique list entries', () => {
  assert.deepEqual(parseCatalogNumbers(' 03-5 '), [3, 4, 5]);
  assert.deepEqual(parseCatalogNumbers('[7, 2, 7, 4]'), [2, 4, 7]);
});

test('accepts a single batch number only when enabled', () => {
  assert.deepEqual(parseCatalogNumbers('007', { allowSingle: true }), [7]);
  assert.throws(() => parseCatalogNumbers('7'), /Unrecognised input/);
  assert.throws(() => parseCatalogNumbers('0', { allowSingle: true }), /positive safe integer/);
});

test('rejects malformed selections and unsafe catalog numbers', () => {
  assert.throws(() => parseCatalogNumbers('5-5'), /left must be less/);
  assert.throws(() => parseCatalogNumbers('0-2'), /positive safe integers/);
  assert.throws(() => parseCatalogNumbers('1-9007199254740993'), /positive safe integers/);
  assert.throws(() => parseCatalogNumbers('[1,]'), /Invalid array format/);
  assert.throws(() => parseCatalogNumbers('[]'), /at least one element/);
  assert.throws(() => parseCatalogNumbers('[null]'), /positive safe integer/);
  assert.throws(() => parseCatalogNumbers('["1"]'), /positive safe integer/);
});
