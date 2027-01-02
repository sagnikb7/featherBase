/**
 * Integration-style tests for getAllBirds & getGroups using the in-memory
 * catalog index with relevance ranking. No real DB needed.
 */
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import birdModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';
import { clearBirdCache, getAllBirds, getGroups, getTaxonomyCounts } from '#services/birdService.js';

const FIXTURE_BIRDS = [
  {
    serialNumber: 1,
    name: 'Barn Owl',
    scientificName: 'Tyto alba',
    order: 'Strigiformes',
    family: 'Tytonidae',
    commonGroup: 'Owls',
  },
  {
    serialNumber: 2,
    name: 'Indian Eagle-Owl',
    scientificName: 'Bubo bengalensis',
    order: 'Strigiformes',
    family: 'Strigidae',
    commonGroup: 'Owls',
  },
  {
    serialNumber: 3,
    name: 'Crested Serpent Eagle',
    scientificName: 'Spilornis cheela',
    order: 'Accipitriformes',
    family: 'Accipitridae',
    commonGroup: 'Eagles',
  },
  {
    serialNumber: 4,
    name: 'Steppe Eagle',
    scientificName: 'Aquila nipalensis',
    order: 'Accipitriformes',
    family: 'Accipitridae',
    commonGroup: 'Eagles',
  },
  {
    serialNumber: 5,
    name: 'Eagle',
    scientificName: 'Aquila demo',
    order: 'Accipitriformes',
    family: 'Accipitridae',
    commonGroup: 'Eagles',
  },
  {
    serialNumber: 6,
    name: 'Eaglet Demo',
    scientificName: 'Demo avis',
    order: 'Accipitriformes',
    family: 'Accipitridae',
    commonGroup: 'Eagles',
  },
  {
    serialNumber: 7,
    name: 'Grey Francolin',
    scientificName: 'Ortygornis pondicerianus',
    order: 'Galliformes',
    family: 'Phasianidae',
    commonGroup: 'Gamebirds',
  },
  {
    serialNumber: 8,
    name: 'Common Kestrel',
    scientificName: 'Falco tinnunculus',
    order: 'Falconiformes',
    family: 'Falconidae',
    commonGroup: 'Falcons',
  },
  {
    serialNumber: 9,
    name: 'Booted Hawk',
    scientificName: 'Eaglella minuta',
    order: 'Accipitriformes',
    family: 'Accipitridae',
    commonGroup: 'Hawks',
  },
  {
    serialNumber: 10,
    name: 'Tawny Buzzard',
    scientificName: 'Buteo demo',
    order: 'Accipitriformes',
    family: 'Accipitridae',
    commonGroup: 'Eagles',
  },
  {
    serialNumber: 11,
    name: 'Surfowl',
    scientificName: 'Demo maris',
    order: 'Charadriiformes',
    family: 'Laridae',
    commonGroup: 'Gulls',
  },
];

let getMock;

beforeEach((t) => {
  clearBirdCache();
  getMock = t.mock.method(birdModel, 'get', async () => FIXTURE_BIRDS);
  t.mock.method(metaModel, 'get', async () => []);
});

describe('getAllBirds — in-memory catalog caching', () => {
  it('loads the catalog once and reuses it across searches and getGroups', async () => {
    await getAllBirds({ search: 'owl' });
    await getAllBirds({ family: 'Falconidae' });
    const groups = await getGroups();

    assert.equal(getMock.mock.callCount(), 1, 'should only query Mongo once');
    assert.deepEqual(groups[0], { title: 'Eagles', count: 5 });
    assert.ok(groups.some((g) => g.title === 'Owls' && g.count === 2));

    const counts = await getTaxonomyCounts({
      order: 'Strigiformes',
      family: 'Strigidae',
      commonGroup: 'Owls',
    });
    assert.deepEqual(counts, { order: 2, family: 1, group: 2 });
    assert.equal(getMock.mock.callCount(), 1, 'taxonomyCounts should reuse cached index');
  });
});

describe('getAllBirds — numeric search', () => {
  it('returns the exact serialNumber match', async () => {
    const res = await getAllBirds({ search: '7' });
    assert.deepEqual(res.data.map((b) => b.serialNumber), [7]);
    assert.equal(res.pagination.total, 1);
  });

  it('returns empty results when serial does not exist', async () => {
    const res = await getAllBirds({ search: '999' });
    assert.deepEqual(res.data, []);
    assert.equal(res.pagination.total, 0);
  });
});

describe('getAllBirds — relevance ranking', () => {
  it('ranks exact name (1) > prefix (2) > word-boundary (3) > scientific (4) > taxonomy (5)', async () => {
    const res = await getAllBirds({ search: 'eagle', size: 20 });
    assert.deepEqual(
      res.data.map((b) => b.serialNumber),
      [
        5, // 1: exact name "Eagle"
        6, // 2: prefix name "Eaglet Demo"
        2, // 3: word-boundary "Indian Eagle-Owl" (lower serial)
        3, // 3: word-boundary "Crested Serpent Eagle"
        4, // 3: word-boundary "Steppe Eagle"
        9, // 4: scientificName "Eaglella minuta"
        10, // 5: commonGroup "Eagles"
      ],
    );
  });

  it('does not match mid-word substrings and respects grey/gray flexibility', async () => {
    const owlRes = await getAllBirds({ search: 'owl' });
    assert.deepEqual(owlRes.data.map((b) => b.serialNumber), [1, 2]);

    const grayRes = await getAllBirds({ search: 'gray francolin' });
    assert.deepEqual(grayRes.data.map((b) => b.serialNumber), [7]);
  });
});

describe('getAllBirds — independent filters and browse order', () => {
  it('filters case-insensitively by group, order, and family in serialNumber order', async () => {
    assert.deepEqual(
      (await getAllBirds({ group: 'owls' })).data.map((b) => b.serialNumber),
      [1, 2],
    );
    assert.deepEqual(
      (await getAllBirds({ order: 'galliformes' })).data.map((b) => b.serialNumber),
      [7],
    );
    assert.deepEqual(
      (await getAllBirds({ family: 'falconidae' })).data.map((b) => b.serialNumber),
      [8],
    );
  });

  it('paginates deterministically in serialNumber order when browsing without search', async () => {
    const page2 = await getAllBirds({ page: 2, size: 3 });
    assert.deepEqual(page2.data.map((b) => b.serialNumber), [4, 5, 6]);
    assert.deepEqual(page2.pagination, {
      page: 2,
      size: 3,
      total: FIXTURE_BIRDS.length,
      totalPages: 4,
      hasNext: true,
      hasPrevious: true,
    });
  });
});
