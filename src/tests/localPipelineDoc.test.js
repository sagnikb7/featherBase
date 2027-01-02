import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import express from 'express';
import registerLocalPipelineDoc, { buildCatalogSummary } from '../middlewares/localPipelineDoc.js';

async function withTempPipelineApp(fn) {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), 'fb-pipeline-doc-'));
  await mkdir(path.join(rootDir, 'docs/pipeline'), { recursive: true });
  await mkdir(path.join(rootDir, 'DataCollector/wiki_archive'), { recursive: true });
  await mkdir(path.join(rootDir, 'data/local-dump/latest'), { recursive: true });

  await writeFile(path.join(rootDir, 'docs/pipeline-explainer.html'), '<!doctype html><h1>Pipeline</h1>');
  await writeFile(path.join(rootDir, 'docs/pipeline/data.js'), 'const CATALOG_STATE = { completedSpecies: 800 };\n');
  await writeFile(path.join(rootDir, 'docs/pipeline/pipeline.css'), 'body { color: inherit; }\n');
  await writeFile(
    path.join(rootDir, 'DataCollector/wiki_archive/0001-pterocles_a.md'),
    '# Bird A\n\nTest wiki markdown.',
  );
  await writeFile(
    path.join(rootDir, 'data/local-dump/latest/birds.json'),
    JSON.stringify([
      {
        serialNumber: 1,
        name: 'Bird A',
        scientificName: 'Pterocles a',
        order: 'Pterocliformes',
        family: 'Pteroclidae',
        commonGroup: 'Sandgrouse',
        iucnStatus: 'LC',
        seasonalityInIndia: 'Resident',
        size: 'medium',
        colors: ['Buff', 'black'],
      },
    ]),
  );

  const app = express();
  registerLocalPipelineDoc(app, rootDir);
  // Simulate SPA catch-all so we prove /pipeline/api/* never falls through to HTML.
  app.use((req, res) => {
    res.type('html').status(200).send('<!doctype html><html><body>SPA fallback</body></html>');
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(rootDir, { recursive: true, force: true });
  }
}

describe('buildCatalogSummary', () => {
  it('builds taxonomy tree, color counts, breakdowns, and health flags', () => {
    const birds = [
      {
        serialNumber: 1,
        name: 'Bird A',
        scientificName: 'Pterocles a',
        order: 'Pterocliformes',
        family: 'Pteroclidae',
        commonGroup: 'Sandgrouse',
        iucnStatus: 'LC',
        seasonalityInIndia: 'Resident',
        size: 'medium',
        colors: ['Buff', 'black', 'buff'],
      },
      {
        serialNumber: 2,
        name: 'Bird B',
        scientificName: 'Pterocles b',
        order: 'Pteroclidiformes',
        family: 'Pteroclidae',
        commonGroup: 'Sandgrouse',
        iucnStatus: 'VU',
        seasonalityInIndia: 'Winter visitor',
        size: 'small',
        colors: ['buff', 'lilac'],
      },
    ];
    const wikiFiles = [{ filename: '0001-pterocles_a.md', serial: 1, slug: 'pterocles_a', bytes: 100 }];

    const summary = buildCatalogSummary(birds, wikiFiles);

    assert.equal(summary.snapshotCount, 2);
    assert.equal(summary.counts.orders, 2);
    assert.equal(summary.counts.families, 2);
    assert.equal(summary.counts.commonGroups, 2);
    assert.equal(summary.counts.colors, 3);
    assert.equal(summary.colors[0].color, 'buff');
    assert.equal(summary.colors[0].count, 2);
    assert.equal(summary.healthFlags.similarOrders.length, 1);
    assert.deepEqual(summary.healthFlags.similarOrders[0].orders, ['Pteroclidiformes', 'Pterocliformes']);
    assert.equal(summary.healthFlags.missingWiki.length, 1);
    assert.equal(summary.healthFlags.missingWiki[0].serial, 2);
    assert.equal(summary.taxonomyTree[1].families[0].groups[0].species[0].wikiFile, '0001-pterocles_a.md');
  });
});

describe('/pipeline/api/* HTTP harness', () => {
  it('serves JSON for wiki-archive and catalog-summary and raw Markdown for a valid file', async () => {
    await withTempPipelineApp(async (baseUrl) => {
      const cssRes = await fetch(`${baseUrl}/pipeline/pipeline.css`);
      assert.equal(cssRes.status, 200);
      assert.match(cssRes.headers.get('content-type') || '', /text\/css/);

      const jsRes = await fetch(`${baseUrl}/pipeline/data.js`);
      assert.equal(jsRes.status, 200);
      assert.match(jsRes.headers.get('content-type') || '', /javascript/);

      const badAssetRes = await fetch(`${baseUrl}/pipeline/..%2Fpackage.json`);
      assert.equal(badAssetRes.status, 404);
      assert.match(badAssetRes.headers.get('content-type') || '', /application\/json/);

      const listRes = await fetch(`${baseUrl}/pipeline/api/wiki-archive`);
      assert.equal(listRes.status, 200);
      assert.match(listRes.headers.get('content-type') || '', /application\/json/);
      const listJson = await listRes.json();
      assert.equal(listJson.count, 1);
      assert.equal(listJson.files[0].filename, '0001-pterocles_a.md');

      const mdRes = await fetch(`${baseUrl}/pipeline/api/wiki-archive/0001-pterocles_a.md`);
      assert.equal(mdRes.status, 200);
      assert.match(mdRes.headers.get('content-type') || '', /text\/plain/);
      const mdText = await mdRes.text();
      assert.match(mdText, /^# Bird A/m);

      const badRes = await fetch(`${baseUrl}/pipeline/api/wiki-archive/..%2Fpackage.json`);
      assert.equal(badRes.status, 400);
      assert.match(badRes.headers.get('content-type') || '', /application\/json/);

      const missingRes = await fetch(`${baseUrl}/pipeline/api/wiki-archive/9999-missing.md`);
      assert.equal(missingRes.status, 404);
      assert.match(missingRes.headers.get('content-type') || '', /application\/json/);

      const summaryRes = await fetch(`${baseUrl}/pipeline/api/catalog-summary`);
      assert.equal(summaryRes.status, 200);
      assert.match(summaryRes.headers.get('content-type') || '', /application\/json/);
      const summary = await summaryRes.json();
      assert.equal(summary.snapshotCount, 1);
      assert.equal(summary.taxonomyTree[0].name, 'Pterocliformes');
    });
  });

  it('rejects non-loopback / proxied requests with 404 JSON instead of SPA HTML', async () => {
    await withTempPipelineApp(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/pipeline/api/wiki-archive`, {
        headers: { 'x-forwarded-for': '203.0.113.10' },
      });
      assert.equal(res.status, 404);
      assert.match(res.headers.get('content-type') || '', /application\/json/);
    });
  });
});
