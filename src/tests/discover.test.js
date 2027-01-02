import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import serverless from 'serverless-http';
import app from '#src/app.js';
import birdModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';
import { clearBirdCache } from '#services/birdService.js';
import { getTaxonomyMeta, sanitizeFamilySummary } from '#services/taxonomyGlossary.js';

beforeEach(() => clearBirdCache());

const fixtureBirds = [
  {
    serialNumber: 12,
    name: 'Indian Roller',
    scientificName: 'Coracias benghalensis',
    order: 'Coraciiformes',
    family: 'Coraciidae',
    commonGroup: 'Rollers',
    colors: ['blue', 'rufous', 'brown'],
    diet: ['insects', 'beetles', 'lizards'],
    habitat: ['open woodland', 'agricultural fields'],
    bestSeenAt: ['Jim Corbett National Park, Uttarakhand', 'Keoladeo National Park, Rajasthan'],
    migrationStatus: 'resident',
    iucnStatus: 'LC',
    rarity: 1,
    size: 'medium',
    lengthCm: 33,
  },
  {
    serialNumber: 190,
    name: 'Masked Finfoot',
    scientificName: 'Heliopais personatus',
    order: 'Gruiformes',
    family: 'Heliornithidae',
    commonGroup: 'Finfoots',
    colors: ['brown', 'grey', 'white'],
    diet: ['insects', 'crustaceans', 'snails', 'fish'],
    habitat: ['mangroves', 'swamps'],
    bestSeenAt: ['Sundarbans, West Bengal', 'Kaziranga National Park, Assam'],
    migrationStatus: 'resident',
    iucnStatus: 'CR',
    rarity: 5,
    size: 'large',
    lengthCm: 53,
  },
  {
    serialNumber: 538,
    name: 'White-throated Kingfisher',
    scientificName: 'Halcyon smyrnensis',
    order: 'Coraciiformes',
    family: 'Alcedinidae',
    commonGroup: 'Kingfishers',
    colors: ['blue', 'chestnut', 'white'],
    diet: ['fish', 'crabs', 'insects', 'frogs'],
    habitat: ['wetlands', 'ponds', 'gardens'],
    bestSeenAt: ['Chilika Lake, Odisha'],
    migrationStatus: 'resident',
    iucnStatus: 'LC',
    rarity: 1,
    size: 'medium',
    lengthCm: 28,
  },
  {
    serialNumber: 540,
    name: 'Common Kingfisher',
    scientificName: 'Alcedo atthis',
    order: 'Coraciiformes',
    family: 'Alcedinidae',
    commonGroup: 'Kingfishers',
    colors: ['blue', 'orange', 'white'],
    diet: ['small fish', 'aquatic insects', 'shrimps'],
    habitat: ['rivers', 'lakes', 'marshes'],
    bestSeenAt: ['Keoladeo National Park, Rajasthan'],
    migrationStatus: 'winter visitor',
    iucnStatus: 'LC',
    rarity: 2,
    size: 'small',
    lengthCm: 16,
  },
  {
    serialNumber: 541,
    name: 'Blue-eared Kingfisher',
    scientificName: 'Alcedo meninting',
    order: 'Coraciiformes',
    family: 'Alcedinidae',
    commonGroup: 'Kingfishers',
    colors: ['blue', 'rufous'],
    diet: ['fish', 'crustaceans', 'dragonfly larvae'],
    habitat: ['evergreen forest', 'streams'],
    bestSeenAt: ['Namdapha National Park, Arunachal Pradesh'],
    migrationStatus: 'resident',
    iucnStatus: 'LC',
    rarity: 3,
    size: 'small',
    lengthCm: 16,
  },
  {
    serialNumber: 543,
    name: 'Pied Kingfisher',
    scientificName: 'Ceryle rudis',
    order: 'Coraciiformes',
    family: 'Alcedinidae',
    commonGroup: 'Kingfishers',
    colors: ['black', 'white'],
    diet: ['fish', 'crustaceans', 'aquatic insects'],
    habitat: ['lakes', 'rivers', 'estuaries'],
    bestSeenAt: ['Chilika Lake, Odisha', 'Kaziranga National Park, Assam'],
    migrationStatus: 'resident',
    iucnStatus: 'LC',
    rarity: 2,
    size: 'medium',
    lengthCm: 29,
  },
];

function mountFixtures(t, entries = fixtureBirds) {
  t.mock.method(birdModel, 'distinct', async () => entries.map((b) => b.serialNumber));
  t.mock.method(birdModel, 'get', async ({ serialNumber } = {}) => {
    if (serialNumber == null) return entries;
    if (typeof serialNumber === 'number') {
      return entries.filter((b) => b.serialNumber === serialNumber);
    }
    return [];
  });
  t.mock.method(metaModel, 'get', async ({ serialNumber } = {}) => {
    const allMeta = entries.map((b) => ({
      serialNumber: b.serialNumber,
      images: [{ file: `bird-${b.serialNumber}.jpg`, tags: ['adult'] }],
    }));
    if (serialNumber == null) return allMeta;
    return allMeta.filter((m) => m.serialNumber === serialNumber);
  });
}

const handle = serverless(app);
async function request(path, query = '') {
  const res = await handle({
    version: '2.0',
    rawPath: path,
    rawQueryString: query,
    headers: {},
    requestContext: { http: { method: 'GET', sourceIp: '127.0.0.1' } },
  }, {});
  return { status: res.statusCode, headers: res.headers, body: JSON.parse(res.body) };
}

describe('taxonomy glossary sanitization and lookup', () => {
  it('strips outdated Wikipedia India species-count sentences and keeps punctuation clean', () => {
    const raw = 'Anatidae includes ducks and swans. There are 45 species which have been recorded in India.';
    assert.equal(sanitizeFamilySummary(raw), 'Anatidae includes ducks and swans.');

    const missingDot = 'Columbidae are stout-bodied birds. There are 34 species found in India';
    assert.equal(sanitizeFamilySummary(missingDot), 'Columbidae are stout-bodied birds.');
  });

  it('resolves both Order and Family descriptions including the Pteroclidiformes alias', () => {
    const meta = getTaxonomyMeta({ order: 'Coraciiformes', family: 'Alcedinidae' });
    assert.equal(meta.order?.commonName, 'Rollers, kingfishers, and bee-eaters');
    assert.ok(meta.order?.description.length > 30);
    assert.equal(meta.family?.name, 'Alcedinidae');
    assert.doesNotMatch(meta.family?.description || '', /There are \d+ species/i);

    const sandgrouse = getTaxonomyMeta({ order: 'Pteroclidiformes', family: 'Pteroclidae' });
    assert.equal(sandgrouse.order?.name, 'Pterocliformes');
    assert.equal(sandgrouse.order?.commonName, 'Sandgrouse');
  });
});

describe('GET /v1.0/birds/discover and facet filter parity', () => {
  it('serves deterministic UTC-day discover modules and matches filtered pagination totals 1:1', async (t) => {
    mountFixtures(t);

    for (let dayOffset = 0; dayOffset < 8; dayOffset += 1) {
      clearBirdCache();
      const iso = `2027-01-0${dayOffset + 1}T10:00:00Z`;
      t.mock.timers.enable({ apis: ['Date'], now: new Date(iso) });

      const discoverRes = await request('/v1.0/birds/discover');
      assert.equal(discoverRes.status, 200);
      assert.equal(discoverRes.headers['cache-control'], 'no-cache');
      assert.equal(discoverRes.body.success, true);
      assert.equal(discoverRes.body.day, iso.slice(0, 10));

      const { palette, insight, familySpotlight, singularLineages } = discoverRes.body.data;
      const paletteList = await request('/v1.0/birds', `palette=${palette.slug}`);
      assert.equal(paletteList.status, 200);
      assert.equal(paletteList.body.pagination.total, palette.totalCount);

      for (const bar of insight.bars) {
        const qs = new URLSearchParams(bar.query).toString();
        const filtered = await request('/v1.0/birds', qs);
        assert.equal(filtered.status, 200);
        assert.equal(
          filtered.body.pagination.total,
          bar.count,
          `Insight ${insight.themeId} bar ${bar.id} count mismatch`,
        );
      }

      if (familySpotlight) {
        const famRes = await request('/v1.0/birds', `family=${familySpotlight.family}`);
        assert.equal(famRes.body.pagination.total, familySpotlight.totalCount);
        assert.ok(famRes.body.lens?.description);
      }

      assert.equal(singularLineages.length, 1);
      assert.equal(singularLineages[0].family, 'Heliornithidae');

      t.mock.timers.reset();
    }
  });

  it('returns 404 on /v1.0/birds/discover when catalog is empty and 400 on unknown facet slugs', async (t) => {
    mountFixtures(t, []);
    const emptyRes = await request('/v1.0/birds/discover');
    assert.equal(emptyRes.status, 404);

    const badFacet = await request('/v1.0/birds', 'palette=neon-pink');
    assert.equal(badFacet.status, 400);
  });

  it('attaches taxonomyMeta to GET /v1.0/birds/:id', async (t) => {
    mountFixtures(t);
    const detail = await request('/v1.0/birds/190');
    assert.equal(detail.status, 200);
    assert.equal(detail.body.taxonomyMeta?.family?.name, 'Heliornithidae');
    assert.equal(detail.body.taxonomyMeta?.order?.name, 'Gruiformes');
  });

  it('bundles netlify/functions/api.mjs cleanly to CommonJS without import.meta warnings', () => {
    const viteReq = createRequire(path.resolve(process.cwd(), 'web/node_modules/vite/package.json'));
    const esbuild = viteReq('esbuild');
    const apiBundle = esbuild.buildSync({
      entryPoints: ['netlify/functions/api.mjs'],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      external: ['mongoose'],
      write: false,
    });
    assert.equal(apiBundle.warnings.length, 0);

    const glossaryBundle = esbuild.buildSync({
      entryPoints: ['src/services/taxonomyGlossary.js'],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    });
    const cjsMod = { exports: {} };
    vm.runInNewContext(glossaryBundle.outputFiles[0].text, {
      require: viteReq,
      module: cjsMod,
      exports: cjsMod.exports,
      process,
      Buffer,
      URL,
    });
    const meta = cjsMod.exports.getTaxonomyMeta({ order: 'Gruiformes', family: 'Heliornithidae' });
    assert.equal(meta.family?.name, 'Heliornithidae');
    assert.ok(meta.family?.description?.length > 50);
  });
});
