import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import birdModel from '#models/birdBasicModel.js';
import {
  normalizeNumericRange,
  sizeCategoryForLengthCm,
  validateBirdRecord,
} from '../scripts/birdBatchSchema.js';
import {
  parseWikipediaIndiaListWikitext,
  reconcileSpeciesCatalog,
} from '../scripts/build-species-list.js';
import { convertWikipediaWikitextToMarkdown } from '../scripts/archive-wikipedia.js';
import {
  mapBirdV2,
  processUpsertRecord,
  syncMasterWikipediaUrls,
} from '../scripts/upsert-birds-v2.js';
import { appendBatchVerificationCsv } from '../scripts/record-batch-verification.js';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const validFixtureRecord = {
  Serial_Number: 601,
  Name: 'Barnacle goose',
  Scientific_Name: 'Branta leucopsis',
  IUCN_status: 'LC',
  Habitat: ['coastal marshes', 'wet grasslands', 'estuaries'],
  Distribution_Range_Size: 'large',
  Best_seen_at: ['Harike Wetland, Punjab', 'Gajoldoba, West Bengal'],
  Migration_status: 'vagrant',
  Seasonality_in_India: 'vagrant',
  Order: 'Anseriformes',
  Family: 'Anatidae',
  Common_grouping: 'Ducks, Geese, and Waterfowl',
  Rarity: 5,
  How_to_identify: [
    'Medium black-and-white goose with creamy-white face,',
    'black neck and breast, and silver-grey barred upperparts.',
  ].join(' '),
  Primary_colors_of_the_bird: 'black, white, grey',
  Size_of_the_bird: { category: 'large', length_cm: 62 },
  Weight_g: { min: 1210, max: 2230 },
  Wingspan_cm: { min: 120, max: 145 },
  Call_description: 'Sharp, single-syllable barking "gnuk"',
  Juvenile_description: 'Duller black neck and greyer face speckles than adults.',
  Similar_species_in_India: ['Bar-headed goose', 'Red-breasted goose'],
  Diet: ['grasses', 'sedges', 'aquatic plants', 'seeds'],
  Verification: {
    status: 'verified',
    date: '2026-12-30',
    source: 'Wikipedia+eBird',
    draft_model: 'Gemini 4 Hydrogen',
    verifier_model: 'Gemini 4 Neon',
    corrections_count: 0,
    notes: 'Confirmed rare winter vagrant to northern India.',
  },
};

describe('strict batch schema and measurement helpers', () => {
  it('accepts a valid schema-compliant record and rejects invented enums or keys', () => {
    assert.ok(validateBirdRecord(validFixtureRecord));
    assert.ok(validateBirdRecord({
      ...validFixtureRecord,
      IUCN_status: 'NE',
      Migration_status: 'altitudinal migrant',
      Seasonality_in_India: 'year-round',
    }));
    assert.ok(validateBirdRecord({
      ...validFixtureRecord,
      IUCN_status: 'DD',
      Migration_status: 'local migrant',
      Seasonality_in_India: 'monsoon visitor',
    }));
    assert.ok(validateBirdRecord({
      ...validFixtureRecord,
      IUCN_status: 'CR',
      Migration_status: 'resident',
      Seasonality_in_India: 'extirpated',
      Best_seen_at: ['Historical records only (India)'],
    }));

    assert.throws(
      () => validateBirdRecord({
        ...validFixtureRecord,
        Size_of_the_bird: { category: 'medium-large', length_cm: 62 },
      }),
      /Size_of_the_bird\.category/,
    );

    assert.throws(
      () => validateBirdRecord({ ...validFixtureRecord, Extra_Invented_Field: 'nope' }),
      /not allowed/,
    );

    assert.throws(
      () => validateBirdRecord({ ...validFixtureRecord, Rarity: 6 }),
      /Rarity/,
    );
  });

  it('normalizes empty or single-sided numeric ranges and computes deterministic size buckets', () => {
    assert.equal(normalizeNumericRange({ min: null, max: null }), null);
    assert.deepEqual(normalizeNumericRange({ min: 450, max: null }), { min: 450, max: 450 });
    assert.deepEqual(normalizeNumericRange({ min: 800, max: 600 }), { min: 600, max: 800 });

    assert.equal(sizeCategoryForLengthCm(12), 'tiny');
    assert.equal(sizeCategoryForLengthCm(20), 'small');
    assert.equal(sizeCategoryForLengthCm(42), 'medium');
    assert.equal(sizeCategoryForLengthCm(65), 'large');
    assert.equal(sizeCategoryForLengthCm(110), 'very large');
  });
});

describe('Wikipedia list reconciliation and serial-drift protection', () => {
  it('locks existing DB serial numbers when Wikipedia inserts a new species ahead of them', () => {
    const wikitext = [
      '== Ducks, geese, and waterfowl ==',
      '{| class="wikitable"',
      '! Common name !! Binomial !! Comments',
      '|-',
      '|[[Fulvous whistling duck]]',
      "|''Dendrocygna bicolor''",
      '|',
      '|-',
      '|[[Barnacle goose]]',
      "|''Branta leucopsis''",
      '|(V)<ref>citation</ref>',
      '|-',
      '|[[Lesser whistling duck]]',
      "|''Dendrocygna javanica''",
      '|',
      '|}',
    ].join('\n');

    const wikiRows = parseWikipediaIndiaListWikitext(wikitext);
    assert.equal(wikiRows.length, 3);
    assert.equal(wikiRows[1].indiaNotes, '(V)');

    const existingBirds = [
      {
        serialNumber: 1,
        v1Name: 'Fulvous Whistling Duck',
        v1ScientificName: 'Dendrocygna bicolor',
        dbScientificName: 'Dendrocygna bicolor',
        dbSpeciesCode: 'fuwduc',
        dataStatus: 'v2_complete',
      },
      {
        serialNumber: 2,
        v1Name: 'Lesser Whistling Duck',
        v1ScientificName: 'Dendrocygna javanica',
        dbScientificName: 'Dendrocygna javanica',
        dbSpeciesCode: 'lewduc1',
        dataStatus: 'v1_needs_v2',
      },
    ];

    const ebirdMaps = {
      scientificNameMap: new Map([
        ['dendrocygna bicolor', {
          scientificName: 'Dendrocygna bicolor',
          speciesCode: 'fuwduc',
          category: 'species',
          order: 'Anseriformes',
          familySciName: 'Anatidae',
          familyComName: 'Ducks, Geese, and Waterfowl',
        }],
        ['dendrocygna javanica', {
          scientificName: 'Dendrocygna javanica',
          speciesCode: 'lewduc1',
          category: 'species',
          order: 'Anseriformes',
          familySciName: 'Anatidae',
          familyComName: 'Ducks, Geese, and Waterfowl',
        }],
        ['branta leucopsis', {
          scientificName: 'Branta leucopsis',
          speciesCode: 'bargoo',
          category: 'species',
          order: 'Anseriformes',
          familySciName: 'Anatidae',
          familyComName: 'Ducks, Geese, and Waterfowl',
        }],
      ]),
      commonNameMap: new Map(),
      normalizedCommonNameMap: new Map(),
    };

    const imageCountsBySci = new Map([
      ['dendrocygna bicolor', 4],
      ['dendrocygna javanica', 4],
    ]);

    const reconciled = reconcileSpeciesCatalog({
      wikiRows,
      existingBirds,
      ebirdMaps,
      imageCountsBySci,
      noImageSerials: new Set([3]),
      verifiedDate: '2026-12-30',
    });

    // Lesser whistling duck stays at serial #2 despite being row #3 on Wikipedia; Barnacle goose gets #3
    assert.deepEqual(
      reconciled.map((r) => ({
        serial: r.serial_number,
        wikiIdx: r.wiki_list_index,
        sci: r.scientific_name,
        hasImages: r.has_images,
        imageStatus: r.image_status,
        status: r.data_status,
      })),
      [
        {
          serial: 1, wikiIdx: 1, sci: 'Dendrocygna bicolor',
          hasImages: true, imageStatus: 'complete', status: 'v2_complete',
        },
        {
          serial: 2, wikiIdx: 3, sci: 'Dendrocygna javanica',
          hasImages: true, imageStatus: 'complete', status: 'v1_needs_v2',
        },
        {
          serial: 3, wikiIdx: 2, sci: 'Branta leucopsis',
          hasImages: false, imageStatus: 'no_images_available', status: 'pending_new',
        },
      ],
    );
  });
});

describe('Wikipedia Markdown archiver cleanup', () => {
  it('converts units, extracts infobox status, and strips References, External links, Folklore, and galleries', () => {
    const sampleWiki = [
      '{{speciesbox',
      '| name = Barnacle goose',
      '| status = LC',
      '| status_system = IUCN3.1',
      '}}',
      "[[File:Nested [[Link]] caption.jpg|thumb]]The '''barnacle goose''' "
        + 'measures {{convert|55|–|70|cm|in}}.<ref>Ref 1</ref>',
      '== Description ==',
      'Black neck and white face.',
      '<gallery>',
      'File:Photo1.jpg|Caption 1',
      '</gallery>',
      '== Folklore ==',
      'Medieval driftwood myth.',
      '== References ==',
      '{{reflist}}',
      '=== Cited texts ===',
      '* Book 1',
      '== External links ==',
      '* [https://example.com Link]',
    ].join('\n');

    const md = convertWikipediaWikitextToMarkdown(sampleWiki, {
      serialNumber: 601,
      commonName: 'Barnacle goose',
      scientificName: 'Branta leucopsis',
      wikipediaUrl: 'https://en.wikipedia.org/wiki/Barnacle_goose',
      ebirdSlug: 'bargoo',
      order: 'Anseriformes',
      family: 'Anatidae',
      commonGroup: 'Ducks, Geese, and Waterfowl',
      indiaNotes: '(V)',
      archivedDate: '2026-12-30',
    });

    assert.match(md, /Wikipedia Infobox IUCN\*\*: `LC`/);
    assert.match(md, /measures 55–70 cm\./);
    assert.match(md, /## Description/);
    assert.doesNotMatch(md, /References|Cited texts|External links|Folklore|File:Photo1/);
    assert.doesNotMatch(md, /^\s*\]\]/m);
  });
});

describe('upsert-birds-v2 drift-safe persistence', () => {
  const ebirdMaps = {
    scientificNameMap: new Map([
      ['branta leucopsis', {
        scientificName: 'Branta leucopsis',
        speciesCode: 'bargoo',
        category: 'species',
        order: 'Anseriformes',
        familySciName: 'Anatidae',
        familyComName: 'Ducks, Geese, and Waterfowl',
      }],
    ]),
    normalizedCommonNameMap: new Map(),
  };

  it('refuses to overwrite an occupied serialNumber belonging to a different species', async (t) => {
    t.mock.method(birdModel, 'getOne', async (query) => {
      if (query.serialNumber === 4) {
        return { _id: 'existing-4', serialNumber: 4, name: 'Bar-headed Goose', scientificName: 'Anser indicus' };
      }
      return null;
    });
    const update = t.mock.method(birdModel, 'update', async () => {});
    const create = t.mock.method(birdModel, 'create', async () => {});

    const res = await processUpsertRecord(validFixtureRecord, 4, ebirdMaps, { dryRun: false });

    assert.equal(res.outcome, 'serial_conflict_skipped');
    assert.equal(update.mock.callCount(), 0);
    assert.equal(create.mock.callCount(), 0);
  });

  it('creates a new bird with ebirdSlug and structured verification when slot is free', async (t) => {
    t.mock.method(birdModel, 'getOne', async () => null);
    const create = t.mock.method(birdModel, 'create', async (doc) => ({ _id: 'new-id', ...doc }));

    const res = await processUpsertRecord(validFixtureRecord, 601, ebirdMaps, { dryRun: false });

    assert.equal(res.outcome, 'created');
    assert.equal(res.ebirdSlug, 'bargoo');
    assert.equal(create.mock.callCount(), 1);
    const [createdDoc] = create.mock.calls[0].arguments;
    assert.equal(createdDoc.ebirdSlug, 'bargoo');
    assert.equal(createdDoc.speciesCode, 'bargoo');
    assert.equal(createdDoc.pipelineVersion, 'fb-pipeline-v3.0');
    assert.equal(createdDoc.verification.scientificName.source, 'eBird');
    assert.equal(createdDoc.verification.ornithology.pipelineVersion, 'fb-pipeline-v3.0');
    assert.equal(createdDoc.verification.ornithology.verifierModel, 'Gemini 4 Neon');
  });

  it('maps v2 fields deterministically and records audit rows into verification CSV', async (t) => {
    const mapped = mapBirdV2(
      validFixtureRecord,
      ebirdMaps.scientificNameMap.get('branta leucopsis'),
      'https://en.wikipedia.org/wiki/Barnacle_goose',
    );
    assert.equal(mapped.ebirdSlug, 'bargoo');
    assert.equal(mapped.wikipediaUrl, 'https://en.wikipedia.org/wiki/Barnacle_goose');
    assert.equal(mapped.size, 'large');
    assert.deepEqual(mapped.weightG, { min: 1210, max: 2230 });

    const dir = await mkdtemp(path.join(tmpdir(), 'fb-verify-'));
    try {
      const batchPath = path.join(dir, 'batch.json');
      const csvPath = path.join(dir, 'verification.csv');
      const masterPath = path.join(dir, 'master.csv');
      await writeFile(batchPath, JSON.stringify([validFixtureRecord]), 'utf8');
      const count = await appendBatchVerificationCsv(batchPath, csvPath);
      assert.equal(count, 1);
      const csvText = await readFile(csvPath, 'utf8');
      assert.match(csvText, /601,Barnacle goose,Branta leucopsis,bargoo,fb-pipeline-v3\.0,verified,2026-12-30/);

      await writeFile(
        masterPath,
        [
          'serial_number,scientific_name,wiki_scientific_name,wikipedia_url',
          '601,Branta leucopsis,Branta leucopsis,https://en.wikipedia.org/wiki/Barnacle_goose',
        ].join('\n'),
        'utf8',
      );
      t.mock.method(birdModel, 'get', async () => [
        { _id: 'id-601', serialNumber: 601, scientificName: 'Branta leucopsis' },
      ]);
      const update = t.mock.method(birdModel, 'update', async () => {});
      const syncStats = await syncMasterWikipediaUrls(masterPath);
      assert.deepEqual(syncStats, { scanned: 1, updated: 1 });
      assert.equal(update.mock.callCount(), 1);
      assert.deepEqual(update.mock.calls[0].arguments, [
        { _id: 'id-601' },
        { $set: { wikipediaUrl: 'https://en.wikipedia.org/wiki/Barnacle_goose' } },
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
