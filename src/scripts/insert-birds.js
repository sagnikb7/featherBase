/* eslint-disable no-console */
import path from 'path';
import { fileURLToPath } from 'url';
import { readFile } from 'fs/promises';
import { parseCatalogNumbers } from './catalogNumbers.js';
import { normalizeColors } from './migrate-colors.js';
import { requireMongoURI, runCatalogScript } from './catalogScript.js';
import birdBasicModel from '#models/birdBasicModel.js';
import { generateMD5Hash } from '#utils/common.js';

const BATCH_SIZE = 10;

const BirdSchema = birdBasicModel;

const makeArray = (rawText) => {
  const a = rawText.split(',')
    .map((c) => c.replace(' and ', '').trim().toLowerCase())
    .filter((c1) => c1);
  return a;
};

const insertBirds = async (fileNumbers) => {
  try {
    for (const batchNumber of fileNumbers) {
      const f = `${batchNumber}.json`;
      console.log(`\n\nReading ${f} \n`);

      const fileContents = await readFile((path.join(process.cwd(), `/data/birds/${f}`)), 'utf8');
      let counter = 0;

      for (const fc of JSON.parse(fileContents)) {
        counter += 1;

        const bird = {
          name: fc.Name,
          serialNumber: ((batchNumber - 1) * BATCH_SIZE) + counter,
          scientificName: fc.Scientific_Name,
          hash: generateMD5Hash(fc.Scientific_Name),
          iucnStatus: fc.IUCN_status,
          habitat: makeArray(fc.Habitat),
          distributionRangeSize: fc.Distribution_Range_Size.toLowerCase(),
          bestSeenAt: fc.Best_seen_at,
          migrationStatus: fc.Migration_status.toLowerCase(),
          family: fc.Family,
          order: fc.Order,
          commonGroup: fc.common_grouping.toLowerCase(),
          rarity: Number.parseInt(fc.Rarity, 10),
          identification: fc.How_to_identify,
          colors: normalizeColors(fc.Primary_colors_of_the_bird),
          size: fc.Size_of_the_bird.split(',')[0].trim().toLowerCase(),
          sizeRange: fc.Size_of_the_bird.split(',')[1].trim().toLowerCase(),
          diet: makeArray(fc.Diet),
        };
        console.log(`inserting --> ${fc.Name}`);
        const oldRecord = await BirdSchema.getOne({ scientificName: fc.Scientific_Name });
        if (oldRecord) {
          console.log('record already present, skipping');
          // eslint-disable-next-line no-continue
          continue;
        }

        const resp = await BirdSchema.create(bird);
        console.log(' ', resp._id);
      }
    }

    return true;
  } catch (error) {
    console.error(error);
  }
};

export default insertBirds;

// ESM equivalent of `require.main === module` — only runs when executed directly,
// not when imported by another module (e.g. a future re-enable in routes/index.js).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mongoURI = requireMongoURI();

  let fileNumbers;
  try {
    fileNumbers = parseCatalogNumbers(process.argv[2]);
  } catch (err) {
    console.error(`[error] ${err.message}`);
    process.exit(1);
  }

  console.log(`File batches to insert: ${fileNumbers.join(', ')}`);

  await runCatalogScript(mongoURI, async () => {
    await insertBirds(fileNumbers);
    console.log('Done.');
  });
}
