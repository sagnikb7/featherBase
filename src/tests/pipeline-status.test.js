import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCatalogNumbers } from '../scripts/catalogNumbers.js';
import { buildPreflightPlan, validateSerialsAgainstCatalog } from '../scripts/pipeline-status.js';

function makeItem(serial, overrides = {}) {
  return {
    serial,
    name: `Bird ${serial}`,
    scientificName: `Genus species${serial}`,
    ebirdSlug: `bird${serial}`,
    dataStatus: 'pending_new',
    pipelineSignature: '',
    verifiedByWorkflow: false,
    imageStatus: 'pending',
    needsImageScrape: true,
    sciNameVerificationStatus: 'verified_scientific_name',
    taxonomicReviewNeeded: false,
    ...overrides,
  };
}

describe('pipeline-status preflight validation', () => {
  it('rejects reversed and malformed ranges via parseCatalogNumbers', () => {
    assert.throws(() => parseCatalogNumbers('700-200', { allowSingle: true }), /left must be less than right/);
    assert.throws(() => parseCatalogNumbers('0-10', { allowSingle: true }), /positive safe integers/);
    assert.throws(() => parseCatalogNumbers('abc', { allowSingle: true }), /Unrecognised input/);
  });

  it('rejects serials beyond the catalog max', () => {
    assert.throws(
      () => validateSerialsAgainstCatalog([1393, 1394, 1395], 1394),
      /out of catalog range \(1-1394\): 1395/,
    );
    assert.doesNotThrow(() => validateSerialsAgainstCatalog([1, 1394], 1394));
  });

  it('warns on partial batch boundaries and suggests aligned ranges', () => {
    const items = Array.from({ length: 51 }, (_, i) => makeItem(700 + i));
    const plan = buildPreflightPlan(items, 1394);

    assert.equal(plan.batchPlan.length, 6);
    assert.equal(plan.batchPlan[0].batchNo, 70);
    assert.equal(plan.batchPlan[0].isAlignedFullBatch, false);
    assert.deepEqual(plan.suggestedAlignedRanges, {
      trimToFullBatches: '701-750',
      expandToFullBatches: '691-750',
    });
    assert.equal(plan.imageHandOffCommand, 'pnpm pipeline:collect-images "700-750"');
    assert.match(plan.warnings[0], /Batch 70 \(#691-700\) is partially selected/);
  });

  it('omits image hand-off command when all images are resolved and surfaces taxonomic flags', () => {
    const items = Array.from({ length: 10 }, (_, i) => makeItem(201 + i, {
      dataStatus: 'v1_needs_v2',
      imageStatus: 'complete',
      needsImageScrape: false,
      taxonomicReviewNeeded: i === 0,
      sciNameVerificationStatus: i === 0 ? 'unverified_needs_taxonomic_review' : 'verified_scientific_name',
    }));
    const plan = buildPreflightPlan(items, 1394);

    assert.equal(plan.batchPlan[0].isAlignedFullBatch, true);
    assert.equal(plan.suggestedAlignedRanges, null);
    assert.equal(plan.imageHandOffCommand, null);
    assert.equal(plan.taxonomicFlags.length, 1);
    assert.equal(plan.taxonomicFlags[0].serial, 201);
  });
});
