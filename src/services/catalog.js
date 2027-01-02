// Search, lists, and daily picks over an in-memory catalog. Nothing here may depend on MongoDB or
// Node, so the same code can run in the browser.
import { describeActiveLens, matchesFacetFilters } from '#services/discoverFacets.js';
import { seedFromKey } from '#utils/seed.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const buildNameWordBoundaryPattern = (search) => {
  const escaped = escapeRegex(search);
  const hyphenSpaceFlexible = escaped.replace(/[-\s–—]+/g, '[-\\s–—]+');
  return hyphenSpaceFlexible.replace(/\bgrey\b|\bgray\b/gi, 'gr[ae]y');
};

const normalizeListField = (raw) => {
  if (Array.isArray(raw)) return raw.map((x) => String(x || '').trim()).filter(Boolean);
  if (typeof raw === 'string') return raw.split(',').map((x) => x.trim()).filter(Boolean);
  return [];
};

/** Indexes birds that hold the fields of CATALOG_PROJECTION plus an optional `thumbnail`. */
export const buildCatalogIndex = (birds) => {
  const items = [...birds]
    .sort((a, b) => (a.serialNumber ?? 0) - (b.serialNumber ?? 0))
    .map((row) => {
      const colorList = normalizeListField(row.colors).map((c) => c.toLowerCase());
      const dietList = normalizeListField(row.diet);
      const habitatList = normalizeListField(row.habitat);
      const locList = normalizeListField(row.bestSeenAt);
      return {
        ...row,
        thumbnail: row.thumbnail ?? null,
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

  return { items, bySerial, groups, orderCounts, familyCounts, groupCounts };
};

export const countTaxonomy = (index, { order, family, commonGroup } = {}) => {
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

/** Serials to try for a day's bird: its pick, then the next five in case that one has no photos. */
export const dailyCandidates = (day, serials) => {
  const sorted = [...serials].sort((a, b) => a - b);
  const seed = seedFromKey(day);
  return sorted.slice(0, 6).map((_, offset) => sorted[(seed + offset) % sorted.length]);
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

export const toCompactBird = (b) => ({
  id: b.serialNumber,
  serialNumber: b.serialNumber,
  name: b.name,
  scientificName: b.scientificName,
  commonGroup: b.commonGroup,
  thumbnail: b.thumbnail ?? null,
});

/**
 * @param {ReturnType<typeof buildCatalogIndex>} index
 * @param {Record<string, any>} [query] page, size, search, and any filters
 */
export const searchCatalog = (index, {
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
