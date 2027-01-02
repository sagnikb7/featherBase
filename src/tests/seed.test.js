import { createHash } from 'node:crypto';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { seedFromKey } from '#utils/seed.js';

it('matches SHA-256 for daily keys, every padding length, and non-ASCII text', () => {
  const days = Array.from({ length: 800 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
  const lengths = Array.from({ length: 130 }, (_, length) => 'x'.repeat(length));
  for (const key of [...days, ...lengths, 'Żółw 🦉']) {
    assert.equal(seedFromKey(key), createHash('sha256').update(key).digest().readUInt32BE(0), key);
  }
});
