import { createHash } from 'node:crypto';
import NodeCache from 'node-cache';
import birdModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';
import { CONSTANTS } from '#constants/common.js';
import { getTaxonomyMeta } from '#services/taxonomyGlossary.js';
import {
  buildDailyDiscover,
  describeActiveLens,
  matchesFacetFilters,
} from '#services/discoverFacets.js';

const cache = new NodeCache({ stdTTL: 3600 });

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

  serials.sort((a, b) => a - b);
  const seed = createHash('sha256').update(day).digest().readUInt32BE(0);

  let bird = await getBirdById(serials[seed % serials.length]);
  if (bird?.meta?.imageStatus === 'no_images_available' && serials.length > 1) {
    for (let offset = 1; offset < Math.min(serials.length, 6); offset += 1) {
      const candidate = await getBirdById(serials[(seed + offset) % serials.length]);
      if (candidate && candidate.meta?.imageStatus !== 'no_images_available') {
        bird = candidate;
        break;
      }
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
const buildNameWordBoundaryPattern = (search) => {
  const escaped = escapeRegex(search);
  const hyphenSpaceFlexible = escaped.replace(/[-\s–—]+/g, '[-\\s–—]+');
  return hyphenSpaceFlexible.replace(/\bgrey\b|\bgray\b/gi, 'gr[ae]y');
};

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

const normalizeListField = (raw) => {
  if (Array.isArray(raw)) return raw.map((x) => String(x || '').trim()).filter(Boolean);
  if (typeof raw === 'string') return raw.split(',').map((x) => x.trim()).filter(Boolean);
  return [];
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

  const items = [...rows]
    .sort((a, b) => (a.serialNumber ?? 0) - (b.serialNumber ?? 0))
    .map((row) => {
      const colorList = normalizeListField(row.colors).map((c) => c.toLowerCase());
      const dietList = normalizeListField(row.diet);
      const habitatList = normalizeListField(row.habitat);
      const locList = normalizeListField(row.bestSeenAt);
      return {
        ...row,
        thumbnail: thumbBySerial.get(row.serialNumber) ?? null,
        orderLower: (row.order || '').toLowerCase(),
        familyLower: (row.family || '').toLowerCase(),
        groupLower: (row.commonGroup || '').toLowerCase(),
        primaryColor: colorList[0] || '',
        dietJoined: dietList.join(' | ').toLowerCase(),
        habitatJoined: habitatList.join(' | ').toLowerCase(),
        locationsJoined: locList.join(' | '),
        migrationLower: (row.migrationStatus || '').trim().toLowerCase(),
        sizeLower: (row.size || '').trim().toLowerCase(),
      };
    });

  const bySerial = new Map();
  const groupCounts = new Map();
  const orderCounts = new Map();
  const familyCounts = new Map();

  for (const item of items) {
    if (item.serialNumber != null) bySerial.set(item.serialNumber, item);
    if (item.commonGroup) {
      groupCounts.set(item.commonGroup, (groupCounts.get(item.commonGroup) || 0) + 1);
    }
    if (item.orderLower) {
      orderCounts.set(item.orderLower, (orderCounts.get(item.orderLower) || 0) + 1);
    }
    if (item.familyLower) {
      familyCounts.set(item.familyLower, (familyCounts.get(item.familyLower) || 0) + 1);
    }
  }

  const groups = Array.from(groupCounts, ([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count);

  const index = { items, bySerial, groups, orderCounts, familyCounts, groupCounts };
  cache.set('catalogIndex', index);
  return index;
};

const getTaxonomyCounts = async ({ order, family, commonGroup } = {}) => {
  const index = await getCatalogIndex();
  const orderCount = order ? index.orderCounts.get(order.toLowerCase()) ?? null : null;
  const familyCount = family ? index.familyCounts.get(family.toLowerCase()) ?? null : null;
  const groupEntry = commonGroup
    ? index.groups.find((g) => g.title.toLowerCase() === commonGroup.toLowerCase())
    : null;
  return {
    order: orderCount,
    family: familyCount,
    group: groupEntry?.count ?? null,
  };
};

const getGroups = async () => {
  const { groups } = await getCatalogIndex();
  return groups;
};

const getCatalogTotal = async () => {
  const { items } = await getCatalogIndex();
  return items.length;
};

const scoreBirdMatch = (bird, qLower, { exactRe, prefixRe, wordRe }) => {
  const name = bird.name || '';
  if (exactRe.test(name)) return 1;
  if (prefixRe.test(name)) return 2;
  if (wordRe.test(name)) return 3;
  if (wordRe.test(bird.scientificName || '')) return 4;
  if (
    bird.groupLower.startsWith(qLower)
    || bird.familyLower.startsWith(qLower)
    || bird.orderLower.startsWith(qLower)
  ) {
    return 5;
  }
  return 0;
};

const toCompactBird = (b) => ({
  id: b.serialNumber,
  serialNumber: b.serialNumber,
  name: b.name,
  scientificName: b.scientificName,
  commonGroup: b.commonGroup,
  thumbnail: b.thumbnail ?? null,
});

const getDailyDiscover = async (day) => {
  const cacheKey = `discover:${day}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const index = await getCatalogIndex();
  const payload = buildDailyDiscover(day, index, toCompactBird);
  if (payload) cache.set(cacheKey, payload);
  return payload;
};

const getAllBirds = async ({
  page = 1,
  size = 10,
  search,
  family,
  group,
  order,
  palette,
  dietGuild,
  movement,
  iucn,
  bodySize,
  hotspot,
  rarity,
  habitatRealm,
} = {}) => {
  const index = await getCatalogIndex();
  const familyLower = family?.toLowerCase();
  const groupLower = group?.toLowerCase();
  const orderLower = order?.toLowerCase();

  let candidates;
  if (search && /^\d+$/.test(search)) {
    const match = index.bySerial.get(Number(search));
    candidates = match ? [match] : [];
  } else {
    candidates = index.items;
  }

  if (familyLower) candidates = candidates.filter((b) => b.familyLower === familyLower);
  if (groupLower) candidates = candidates.filter((b) => b.groupLower === groupLower);
  if (orderLower) candidates = candidates.filter((b) => b.orderLower === orderLower);

  const facetFilters = {
    palette,
    dietGuild,
    movement,
    iucn,
    bodySize,
    hotspot,
    rarity,
    habitatRealm,
  };
  const hasFacet = Object.values(facetFilters).some(Boolean);
  if (hasFacet) {
    candidates = candidates.filter((b) => matchesFacetFilters(b, facetFilters));
  }

  let matched;
  if (search && !/^\d+$/.test(search)) {
    const qLower = search.toLowerCase();
    const pattern = buildNameWordBoundaryPattern(search);
    const regexes = {
      exactRe: new RegExp(`^${pattern}$`, 'i'),
      prefixRe: new RegExp(`^${pattern}`, 'i'),
      wordRe: new RegExp(`\\b${pattern}`, 'i'),
    };
    matched = candidates
      .map((bird) => ({ bird, score: scoreBirdMatch(bird, qLower, regexes) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => a.score - b.score || (a.bird.serialNumber ?? 0) - (b.bird.serialNumber ?? 0))
      .map((entry) => entry.bird);
  } else {
    matched = candidates;
  }

  const total = matched.length;
  const skip = (page - 1) * size;
  const data = matched.slice(skip, skip + size).map(toCompactBird);
  const totalPages = Math.ceil(total / size);
  const lens = describeActiveLens({ family, group, order, ...facetFilters });

  return {
    data,
    ...(lens ? { lens } : {}),
    pagination: {
      page,
      size,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrevious: page > 1,
    },
  };
};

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
