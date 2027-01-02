import NodeCache from 'node-cache';
import birdModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';
import { CONSTANTS } from '#constants/common.js';
import { getTaxonomyMeta } from '#services/taxonomyGlossary.js';
import {
  buildCatalogIndex,
  buildNameWordBoundaryPattern,
  countTaxonomy,
  dailyCandidates,
  searchCatalog,
  toCompactBird,
} from '#services/catalog.js';
import { buildDailyDiscover } from '#services/discoverFacets.js';

const cache = new NodeCache({ stdTTL: 3600 });

const prefixMatch = (list, query) =>
  list.filter((v) => v.toLowerCase().startsWith(query.toLowerCase()));

const clearBirdCache = () => cache.flushAll();

const toThumbnail = (image) => {
  if (!image?.file && !image?.cdn) return null;
  const { IMAGES_BASE } = CONSTANTS.cdn;
  const file = image.file || null;
  const cdn = image.cdn || (file ? `${IMAGES_BASE}/${file}` : null);
  return { file, cdn };
};

const getBirdById = async (id) => {
  const [[data], [metaData]] = await Promise.all([
    birdModel.get({ serialNumber: id }, null, null, { limit: 1 }),
    metaModel.get(
      { serialNumber: id },
      null,
      { _id: 0, ebirdSlug: 1, imageStatus: 1, images: 1 },
      { limit: 1 },
    ),
  ]);
  if (!data) return null;

  const { IMAGES_BASE } = CONSTANTS.cdn;
  const images = (metaData?.images || []).map(({ file, tags }) => ({
    file: file || null,
    cdn: file ? `${IMAGES_BASE}/${file}` : null,
    tags,
  }));
  const ebirdSlug = metaData?.ebirdSlug || data.ebirdSlug || data.speciesCode;
  const imageStatus = metaData?.imageStatus || (images.length > 0 ? 'complete' : undefined);
  return {
    ...data,
    meta: {
      ...(ebirdSlug ? { ebirdSlug } : {}),
      ...(imageStatus ? { imageStatus } : {}),
      images,
    },
  };
};

const getBirdNeighbors = async (serialNumber) => {
  const projection = { _id: 0, serialNumber: 1 };
  const limit = { limit: 1 };
  const [[previous], [next]] = await Promise.all([
    birdModel.get({ serialNumber: { $gte: 1, $lt: serialNumber } }, { serialNumber: -1 }, projection, limit),
    birdModel.get({ serialNumber: { $gt: serialNumber } }, { serialNumber: 1 }, projection, limit),
  ]);
  return { previous: previous?.serialNumber ?? null, next: next?.serialNumber ?? null };
};

const getDailyBird = async (day) => {
  const cacheKey = `daily:${day}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const serials = await birdModel.distinct('serialNumber', { serialNumber: { $gte: 1 } });
  if (!serials.length) return null;

  let bird = null;
  for (const serial of dailyCandidates(day, serials)) {
    const candidate = await getBirdById(serial);
    bird ??= candidate;
    if (candidate && candidate.meta.imageStatus !== 'no_images_available') {
      bird = candidate;
      break;
    }
  }

  if (bird) cache.set(cacheKey, bird);
  return bird;
};

/**
 * Pure filter builder — accepts pre-resolved taxonomic lists so it can be
 * tested without any database or cache dependency.
 *
 * @param {string} search
 * @param {{ orders: string[], families: string[], groups: string[] }} lists
 */
const buildSearchFilterFromLists = (search, { orders = [], families = [], groups = [] } = {}) => {
  if (/^\d+$/.test(search)) {
    return { serialNumber: Number(search) };
  }

  const wordBoundaryRegex = {
    $regex: `\\b${buildNameWordBoundaryPattern(search)}`,
    $options: 'i',
  };

  const matchedOrders = prefixMatch(orders, search);
  const matchedFamilies = prefixMatch(families, search);
  const matchedGroups = prefixMatch(groups, search);

  return {
    $or: [
      { name: wordBoundaryRegex },
      { scientificName: wordBoundaryRegex },
      ...(matchedOrders.length ? [{ order: { $in: matchedOrders } }] : []),
      ...(matchedFamilies.length ? [{ family: { $in: matchedFamilies } }] : []),
      ...(matchedGroups.length ? [{ commonGroup: { $in: matchedGroups } }] : []),
    ],
  };
};

const CATALOG_PROJECTION = {
  _id: 0,
  serialNumber: 1,
  name: 1,
  scientificName: 1,
  order: 1,
  family: 1,
  commonGroup: 1,
  colors: 1,
  diet: 1,
  habitat: 1,
  bestSeenAt: 1,
  migrationStatus: 1,
  iucnStatus: 1,
  rarity: 1,
  size: 1,
  lengthCm: 1,
};

const getCatalogIndex = async () => {
  const cached = cache.get('catalogIndex');
  if (cached) return cached;

  const [rows, metaRows] = await Promise.all([
    birdModel.get({}, { serialNumber: 1 }, CATALOG_PROJECTION),
    metaModel.get({}, null, { _id: 0, serialNumber: 1, images: 1 }),
  ]);

  const thumbBySerial = new Map();
  for (const meta of metaRows || []) {
    if (meta?.serialNumber == null) continue;
    const thumb = toThumbnail(meta.images?.[0]);
    if (thumb) thumbBySerial.set(meta.serialNumber, thumb);
  }

  const index = buildCatalogIndex(rows.map((row) => ({
    ...row,
    thumbnail: thumbBySerial.get(row.serialNumber) ?? null,
  })));
  cache.set('catalogIndex', index);
  return index;
};

const getTaxonomyCounts = async (bird) => countTaxonomy(await getCatalogIndex(), bird);

const getGroups = async () => {
  const { groups } = await getCatalogIndex();
  return groups;
};

const getCatalogTotal = async () => {
  const { items } = await getCatalogIndex();
  return items.length;
};

const getDailyDiscover = async (day) => {
  const cacheKey = `discover:${day}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const index = await getCatalogIndex();
  const payload = buildDailyDiscover(day, index, toCompactBird);
  if (payload) cache.set(cacheKey, payload);
  return payload;
};

const getAllBirds = async (query) => searchCatalog(await getCatalogIndex(), query);

export {
  getBirdById,
  getBirdNeighbors,
  getDailyBird,
  getDailyDiscover,
  getAllBirds,
  getGroups,
  getCatalogTotal,
  getTaxonomyCounts,
  getTaxonomyMeta,
  buildSearchFilterFromLists,
  clearBirdCache,
};
