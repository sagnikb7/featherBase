import { createHash } from 'node:crypto';
import {
  MONOTYPIC_INDIA_FAMILIES,
  conciseParagraph,
  firstSentence,
  getEligibleSpotlightFamilies,
  getFamilyGlossary,
  getOrderGlossary,
} from '#services/taxonomyGlossary.js';

export const PALETTES = [
  {
    slug: 'sapphire',
    title: 'Sapphire, Cobalt & Violet',
    subtitle: 'Rollers, kingfishers, and pittas',
    colors: ['blue', 'violet'],
  },
  {
    slug: 'emerald',
    title: 'Emerald & Canopy Green',
    subtitle: 'Barbets, bee-eaters, parakeets, and green pigeons',
    colors: ['green'],
  },
  {
    slug: 'rufous',
    title: 'Rufous, Chestnut & Cinnamon',
    subtitle: 'Warm rust tones across woodpeckers, crakes, and hoopoes',
    colors: ['rufous', 'chestnut', 'cinnamon', 'rufous-chestnut'],
  },
  {
    slug: 'amber',
    title: 'Golden, Amber & Flame',
    subtitle: 'Sunlit yellows and oranges from flamebacks to ioras',
    colors: ['yellow', 'orange'],
  },
  {
    slug: 'crimson',
    title: 'Rose, Crimson & Scarlet',
    subtitle: 'Tragopans, trogons, and flamingos',
    colors: ['pink', 'crimson', 'red', 'maroon'],
  },
  {
    slug: 'snowy',
    title: 'Snowy & Pied White',
    subtitle: 'Swans, egrets, spoonbills, and terns',
    colors: ['white'],
  },
  {
    slug: 'obsidian',
    title: 'Obsidian & Velvet Black',
    subtitle: 'Hornbills, koels, cormorants, and falconets',
    colors: ['black'],
  },
];

export const DIET_GUILDS = [
  {
    slug: 'invertebrates',
    label: 'Insects & Invertebrates',
    re: new RegExp(
      '\\b(insects?|beetles?|ants?|termites?|grasshoppers?|caterpillars?|spiders?|worms?|earthworms?|'
      + 'moths?|fl(?:y|ies)|dragonfl\\w*|manti(?:d|s)\\w*|cicadas?|crickets?|locusts?|bugs?|'
      + 'arthropods?|invertebrates?|larvae?|grubs?|centipedes?|millipedes?|scorpions?)\\b',
      'i',
    ),
  },
  {
    slug: 'aquatic',
    label: 'Fish & Amphibians',
    re: /\b(fish\w*|squids?|amphibians?|frogs?|tadpoles?|toads?|newts?|aquatic)\b/i,
  },
  {
    slug: 'granivore',
    label: 'Seeds, Grains & Shoots',
    re: new RegExp(
      '\\b(seeds?|grains?|rice|grass\\w*|shoots?|weeds?|plants?|bulbs?|tubers?|roots?|'
      + 'leaf|leaves|buds?|crops?|nuts?|acorns?|bamboo|moss\\w*|ferns?|algae)\\b',
      'i',
    ),
  },
  {
    slug: 'shellfish',
    label: 'Crustaceans & Molluscs',
    re: new RegExp(
      '\\b(crustaceans?|crabs?|shrimps?|mollus[ck]s?|snails?|shellfish|'
      + 'clams?|bivalves?|gastropods?|annelids?|leeches?)\\b',
      'i',
    ),
  },
  {
    slug: 'carnivore',
    label: 'Vertebrate Prey',
    re: new RegExp(
      '\\b(rodents?|mammals?|mouse|mice|voles?|rats?|shrews?|squirrels?|bats?|birds?|pigeons?|'
      + 'waterfowl|shorebirds?|songbirds?|reptiles?|lizards?|snakes?|skinks?|vertebrates?|eggs?|chicks?|nestlings?)\\b',
      'i',
    ),
  },
  {
    slug: 'frugivore',
    label: 'Fruits, Figs & Berries',
    re: /\b(fruits?|berr(?:y|ies)|figs?|drupes?|mangoes?|papayas?|nutmegs?)\b/i,
  },
  {
    slug: 'scavenger',
    label: 'Carrion & Bone',
    re: /\b(carrion|carcass\w*|offal|bones?)\b/i,
  },
  {
    slug: 'nectar',
    label: 'Nectar & Blossoms',
    re: /\b(nectar|blossoms?|pollen)\b/i,
  },
];

export const MOVEMENTS = [
  { slug: 'resident', label: 'Year-Round Residents', values: ['resident'] },
  {
    slug: 'regional',
    label: 'Altitudinal & Regional Migrants',
    values: ['partial migrant', 'altitudinal migrant', 'local migrant'],
  },
  { slug: 'winter', label: 'Winter Visitors', values: ['winter visitor'] },
  { slug: 'vagrant-pelagic', label: 'Vagrants & Ocean Wanderers', values: ['vagrant', 'pelagic'] },
  {
    slug: 'summer-passage',
    label: 'Summer & Passage Migrants',
    values: ['passage migrant', 'summer visitor'],
  },
];

export const IUCN_BUCKETS = [
  { slug: 'cr', label: 'Critically Endangered (CR)', values: ['CR'], tone: 'danger' },
  { slug: 'en', label: 'Endangered (EN)', values: ['EN'], tone: 'danger' },
  { slug: 'vu', label: 'Vulnerable (VU)', values: ['VU'], tone: 'warn' },
  { slug: 'nt', label: 'Near Threatened (NT)', values: ['NT'], tone: 'muted' },
  { slug: 'lc', label: 'Least Concern (LC)', values: ['LC'], tone: 'ok' },
  { slug: 'threatened', label: 'Globally Threatened (CR, EN & VU)', values: ['CR', 'EN', 'VU'], hiddenBar: true },
];

export const SIZE_BUCKETS = [
  { slug: 'tiny', label: 'Tiny', values: ['tiny'] },
  { slug: 'small', label: 'Small', values: ['small'] },
  { slug: 'medium', label: 'Medium', values: ['medium'] },
  { slug: 'large', label: 'Large', values: ['large'] },
  { slug: 'very-large', label: 'Very Large', values: ['very large'] },
];

export const HOTSPOTS = [
  { slug: 'keoladeo', label: 'Keoladeo (Bharatpur), Rajasthan', re: /keoladeo|bharatpur/i },
  { slug: 'kaziranga', label: 'Kaziranga National Park, Assam', re: /kaziranga/i },
  { slug: 'chilika', label: 'Chilika Lake, Odisha', re: /chilika/i },
  { slug: 'corbett', label: 'Jim Corbett, Uttarakhand', re: /corbett/i },
  { slug: 'arunachal', label: 'Namdapha & Eaglenest, Arunachal', re: /namdapha|eaglenest/i },
  { slug: 'kutch', label: 'Rann of Kutch & Nalsarovar, Gujarat', re: /rann of kutch|banni|nalsarovar|nal sarovar/i },
  {
    slug: 'western-ghats',
    label: 'Western Ghats Sanctuaries',
    re: /thattekad|periyar|anamalai|munnar|mudumalai|nagarhole|bandipur/i,
  },
  { slug: 'sundarbans', label: 'Sundarbans Mangroves, West Bengal', re: /sundarbans/i },
];

export const RARITY_BUCKETS = [
  { slug: '1', level: 1, label: 'Common · Everyday & Backyard' },
  { slug: '2', level: 2, label: 'Uncommon · Regular in Habitat' },
  { slug: '3', level: 3, label: 'Rare · Regional Specialists' },
  { slug: '4', level: 4, label: 'Very Rare · Range-Restricted' },
  { slug: '5', level: 5, label: 'Legendary · Vagrants & Icons' },
];

export const HABITAT_REALMS = [
  {
    slug: 'wetlands',
    label: 'Freshwater Wetlands & Rivers',
    re: new RegExp(
      '\\b(marsh\\w*|wetlands?|swamps?|reed\\w*|lakes?|ponds?|'
      + 'rivers?|streams?|reservoirs?|jheels?|padd(?:y|ies)|bogs?)\\b',
      'i',
    ),
  },
  {
    slug: 'forests',
    label: 'Forests & Woodlands',
    re: new RegExp(
      '\\b(forests?|woodlands?|jungles?|sholas?|bamboo|canop\\w*|'
      + 'sal|oaks?|pines?|conifer\\w*|rhododendrons?|groves?)\\b',
      'i',
    ),
  },
  {
    slug: 'coasts',
    label: 'Coasts, Mangroves & Open Sea',
    re: new RegExp(
      '\\b(coast\\w*|estuar\\w*|mudflats?|mangroves?|lagoons?|'
      + 'oceans?|pelagic|seas?|seashores?|beach\\w*|salt pans?|tidal)\\b',
      'i',
    ),
  },
  {
    slug: 'grasslands-arid',
    label: 'Grasslands, Scrub & Semi-Desert',
    re: /\b(grasslands?|scrub\w*|savannas?|savannahs?|deserts?|arid|steppes?|thorn\w*|open country|plains?)\b/i,
  },
  {
    slug: 'human-landscapes',
    label: 'Farmland, Orchards & Gardens',
    re: new RegExp(
      '\\b(agricultur\\w*|farmlands?|cultivat\\w*|gardens?|parks?|'
      + 'orchards?|plantations?|urban|suburban|settlements?|habitations?)\\b',
      'i',
    ),
  },
];

export const VALID_PALETTE_SLUGS = PALETTES.map((p) => p.slug);
export const VALID_DIET_GUILDS = DIET_GUILDS.map((d) => d.slug);
export const VALID_MOVEMENTS = MOVEMENTS.map((m) => m.slug);
export const VALID_IUCN = IUCN_BUCKETS.map((i) => i.slug);
export const VALID_SIZES = SIZE_BUCKETS.map((s) => s.slug);
export const VALID_HOTSPOTS = HOTSPOTS.map((h) => h.slug);
export const VALID_RARITIES = RARITY_BUCKETS.map((r) => r.slug);
export const VALID_HABITAT_REALMS = HABITAT_REALMS.map((h) => h.slug);

function seedFromKey(key) {
  return createHash('sha256').update(key).digest().readUInt32BE(0);
}

function seededShuffle(items, seed) {
  let s = seed >>> 0;
  const rng = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function utcDayNumber(day) {
  const [y, m, d] = String(day).split('-').map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function matchesFacetFilters(bird, filters = {}) {
  if (filters.palette) {
    const def = PALETTES.find((p) => p.slug === filters.palette);
    if (!def || !def.colors.includes(bird.primaryColor)) return false;
  }
  if (filters.dietGuild) {
    const def = DIET_GUILDS.find((d) => d.slug === filters.dietGuild);
    if (!def || !def.re.test(bird.dietJoined)) return false;
  }
  if (filters.movement) {
    const def = MOVEMENTS.find((m) => m.slug === filters.movement);
    if (!def || !def.values.includes(bird.migrationLower)) return false;
  }
  if (filters.iucn) {
    const def = IUCN_BUCKETS.find((i) => i.slug === filters.iucn);
    if (!def || !def.values.includes(bird.iucnStatus)) return false;
  }
  if (filters.bodySize) {
    const def = SIZE_BUCKETS.find((s) => s.slug === filters.bodySize);
    if (!def || !def.values.includes(bird.sizeLower)) return false;
  }
  if (filters.hotspot) {
    const def = HOTSPOTS.find((h) => h.slug === filters.hotspot);
    if (!def || !def.re.test(bird.locationsJoined)) return false;
  }
  if (filters.rarity) {
    if (Number(bird.rarity) !== Number(filters.rarity)) return false;
  }
  if (filters.habitatRealm) {
    const def = HABITAT_REALMS.find((h) => h.slug === filters.habitatRealm);
    if (!def || !def.re.test(bird.habitatJoined)) return false;
  }
  return true;
}

export function describeActiveLens(filters = {}) {
  if (filters.family) {
    const meta = getFamilyGlossary(filters.family);
    return {
      key: 'family',
      value: meta?.name || filters.family,
      eyebrow: meta?.order ? `Family · Order ${meta.order}` : 'Family',
      title: meta?.commonName ? `${meta.commonName} (${meta.name})` : filters.family,
      description: meta?.description || null,
    };
  }
  if (filters.order) {
    const meta = getOrderGlossary(filters.order);
    return {
      key: 'order',
      value: meta?.name || filters.order,
      eyebrow: 'Avian Order',
      title: meta?.commonName ? `${meta.name} · ${meta.commonName}` : filters.order,
      description: meta?.description || null,
    };
  }
  if (filters.group) {
    return { key: 'group', value: filters.group, eyebrow: 'Group', title: filters.group, description: null };
  }
  if (filters.palette) {
    const def = PALETTES.find((p) => p.slug === filters.palette);
    if (def) {
      return {
        key: 'palette',
        value: def.slug,
        eyebrow: 'Primary Plumage',
        title: def.title,
        description: def.subtitle,
      };
    }
  }
  const simpleLookup = [
    ['dietGuild', 'Dietary Guild', DIET_GUILDS],
    ['movement', 'Movement & Seasonality', MOVEMENTS],
    ['iucn', 'IUCN Red List', IUCN_BUCKETS],
    ['bodySize', 'Body Size', SIZE_BUCKETS],
    ['hotspot', 'Birding Hotspot', HOTSPOTS],
    ['rarity', 'Encounter Rarity', RARITY_BUCKETS],
    ['habitatRealm', 'Habitat Realm', HABITAT_REALMS],
  ];
  for (const [param, eyebrow, list] of simpleLookup) {
    if (filters[param]) {
      const def = list.find((entry) => entry.slug === String(filters[param]));
      if (def) {
        return { key: param, value: def.slug, eyebrow, title: def.label, description: null };
      }
    }
  }
  return null;
}

function pctOf(count, total) {
  return total > 0 ? Math.round((count / total) * 100) : 0;
}

function buildInsightForDay(themeIdx, items, familyCounts, toCompactBird) {
  const total = items.length;

  if (themeIdx === 0) {
    const bars = DIET_GUILDS.slice(0, 6).map((d) => {
      const count = items.filter((b) => d.re.test(b.dietJoined)).length;
      return { id: d.slug, label: d.label, count, pct: pctOf(count, total), query: { dietGuild: d.slug } };
    }).sort((a, b) => b.count - a.count);
    const top = bars[0];
    return {
      themeId: 'diet',
      eyebrow: 'Field Insight · Diet',
      title: 'What Fuels Indian Birds?',
      headline: `${top.pct}% (${top.count} of ${total}) eat insects & invertebrates.`,
      footnote: 'Multi-diet species count in each guild.',
      bars,
    };
  }

  if (themeIdx === 1) {
    const bars = MOVEMENTS.map((m) => {
      const count = items.filter((b) => m.values.includes(b.migrationLower)).length;
      return { id: m.slug, label: m.label, count, pct: pctOf(count, total), query: { movement: m.slug } };
    });
    const winter = bars.find((b) => b.id === 'winter');
    return {
      themeId: 'movement',
      eyebrow: 'Field Insight · Migration',
      title: 'Residents vs. Long-Distance Travelers',
      headline: `${winter?.count ?? 0} species (${winter?.pct ?? 0}%) visit India only in winter.`,
      footnote: 'Primary movement strategy across the subcontinent.',
      bars,
    };
  }

  if (themeIdx === 2) {
    const bars = IUCN_BUCKETS.filter((b) => !b.hiddenBar).map((bucket) => {
      const count = items.filter((b) => bucket.values.includes(b.iucnStatus)).length;
      return {
        id: bucket.slug,
        label: bucket.label,
        count,
        pct: pctOf(count, total),
        tone: bucket.tone,
        query: { iucn: bucket.slug },
      };
    });
    const threatenedCount = items.filter((b) => ['CR', 'EN', 'VU'].includes(b.iucnStatus)).length;
    const threatenedPct = pctOf(threatenedCount, total);
    return {
      themeId: 'iucn',
      eyebrow: 'Field Insight · Conservation',
      title: 'IUCN Red List Watch',
      headline: `${threatenedCount} species (${threatenedPct}%) are globally Threatened.`,
      footnote: 'Global IUCN Red List categories.',
      cta: { label: `All ${threatenedCount} Threatened species`, query: { iucn: 'threatened' } },
      bars,
    };
  }

  if (themeIdx === 3) {
    const bars = SIZE_BUCKETS.map((s) => {
      const count = items.filter((b) => s.values.includes(b.sizeLower)).length;
      return { id: s.slug, label: s.label, count, pct: pctOf(count, total), query: { bodySize: s.slug } };
    });
    const measured = items.filter((b) => typeof b.lengthCm === 'number' && b.lengthCm > 0 && b.thumbnail);
    const sortedByLen = [...measured].sort((a, b) => a.lengthCm - b.lengthCm || a.serialNumber - b.serialNumber);
    const smallest = sortedByLen[0];
    const largest = sortedByLen[sortedByLen.length - 1];
    return {
      themeId: 'size',
      eyebrow: 'Field Insight · Scale',
      title: 'Canopy Jewels to Wetland Giants',
      headline: smallest && largest
        ? `Spans ${smallest.lengthCm} cm (${smallest.name}) to ${largest.lengthCm} cm (${largest.name}).`
        : `Body size across ${total} documented species.`,
      footnote: 'Typical adult body length.',
      extremes: smallest && largest ? {
        smallest: { ...toCompactBird(smallest), metric: `${smallest.lengthCm} cm` },
        largest: { ...toCompactBird(largest), metric: `${largest.lengthCm} cm` },
      } : null,
      bars,
    };
  }

  if (themeIdx === 4) {
    const bars = HOTSPOTS.map((h) => {
      const count = items.filter((b) => h.re.test(b.locationsJoined)).length;
      return { id: h.slug, label: h.label, count, pct: pctOf(count, total), query: { hotspot: h.slug } };
    }).sort((a, b) => b.count - a.count).slice(0, 6);
    const top = bars[0];
    return {
      themeId: 'hotspot',
      eyebrow: 'Field Insight · Hotspots',
      title: 'Top Indian Birding Landscapes',
      headline: top
        ? `${top.label.split(',')[0]} hosts ${top.count} documented species.`
        : `Prime sanctuaries across ${total} species.`,
      footnote: 'Verified regional sighting records.',
      bars,
    };
  }

  if (themeIdx === 5) {
    const bars = RARITY_BUCKETS.map((r) => {
      const count = items.filter((b) => Number(b.rarity) === r.level).length;
      return { id: r.slug, label: r.label, count, pct: pctOf(count, total), query: { rarity: r.slug } };
    });
    const common = bars[0];
    return {
      themeId: 'rarity',
      eyebrow: 'Field Insight · Encounter Rate',
      title: 'How Easy Are They to Spot?',
      headline: `${common.count} everyday species live right in parks, wetlands, and gardens.`,
      footnote: 'Typical encounter frequency in the field.',
      bars,
    };
  }

  if (themeIdx === 6) {
    const bars = HABITAT_REALMS.map((h) => {
      const count = items.filter((b) => h.re.test(b.habitatJoined)).length;
      return { id: h.slug, label: h.label, count, pct: pctOf(count, total), query: { habitatRealm: h.slug } };
    }).sort((a, b) => b.count - a.count);
    const top = bars[0];
    return {
      themeId: 'habitat',
      eyebrow: 'Field Insight · Habitats',
      title: 'Five Major Indian Realms',
      headline: top
        ? `${top.count} species (${top.pct}%) rely on ${top.label.toLowerCase()}.`
        : `Major habitats across ${total} species.`,
      footnote: 'Adaptable species often span multiple realms.',
      bars,
    };
  }

  const topFamilies = [...familyCounts.entries()]
    .map(([familyLower, count]) => {
      const meta = getFamilyGlossary(familyLower);
      const familyName = meta?.name || familyLower;
      const label = meta?.commonName ? `${meta.commonName} (${familyName})` : familyName;
      return { id: familyName, label, count, pct: pctOf(count, total), query: { family: familyName } };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 6);
  const leader = topFamilies[0];
  return {
    themeId: 'families',
    eyebrow: 'Field Insight · Taxonomy',
    title: 'Largest Families in the Guide',
    headline: leader
      ? `${leader.label} leads with ${leader.count} species.`
      : `Top avian families across ${total} species.`,
    footnote: 'Tap any family bar to view all species.',
    bars: topFamilies,
  };
}

export function buildDailyDiscover(day, catalogIndex, toCompactBird) {
  const { items, familyCounts } = catalogIndex;
  if (!items.length) return null;

  const dayNum = utcDayNumber(day);
  const photographed = items.filter((b) => Boolean(b.thumbnail));
  const poolSource = photographed.length ? photographed : items;

  const paletteDef = PALETTES[dayNum % PALETTES.length];
  const paletteAll = items.filter((b) => paletteDef.colors.includes(b.primaryColor));
  const paletteWithPhotos = poolSource.filter((b) => paletteDef.colors.includes(b.primaryColor));
  const palettePreview = seededShuffle(
    paletteWithPhotos.length ? paletteWithPhotos : paletteAll,
    seedFromKey(`palette:${day}:${paletteDef.slug}`),
  ).slice(0, 4).map(toCompactBird);

  const insight = buildInsightForDay(dayNum % 8, items, familyCounts, toCompactBird);

  const eligibleFamilies = getEligibleSpotlightFamilies(familyCounts);
  let familySpotlight = null;
  if (eligibleFamilies.length) {
    const orderedFamilies = seededShuffle(eligibleFamilies, seedFromKey('family-epoch-v1'));
    const chosen = orderedFamilies[dayNum % orderedFamilies.length];
    const familyMembers = poolSource.filter((b) => b.familyLower === chosen.name.toLowerCase());
    const fallbackMembers = items.filter((b) => b.familyLower === chosen.name.toLowerCase());
    const previews = seededShuffle(
      familyMembers.length ? familyMembers : fallbackMembers,
      seedFromKey(`family:${day}:${chosen.name}`),
    ).slice(0, 3).map(toCompactBird);

    familySpotlight = {
      family: chosen.name,
      commonName: chosen.commonName,
      order: chosen.order,
      description: conciseParagraph(chosen.description, 2),
      totalCount: chosen.count,
      previewBirds: previews,
    };
  }

  const singularCandidates = poolSource.filter((b) => (
    b.family
    && MONOTYPIC_INDIA_FAMILIES.has(b.family)
    && familyCounts.get(b.familyLower) === 1
  ));
  const singularLineages = seededShuffle(singularCandidates, seedFromKey(`singular:${day}`))
    .slice(0, 3)
    .map((b) => {
      const meta = getFamilyGlossary(b.family);
      return {
        bird: toCompactBird(b),
        family: b.family,
        commonName: meta?.commonName || b.commonGroup || b.family,
        hook: firstSentence(meta?.description || ''),
      };
    });

  return {
    day,
    totalSpecies: items.length,
    palette: {
      slug: paletteDef.slug,
      title: paletteDef.title,
      subtitle: paletteDef.subtitle,
      colors: paletteDef.colors,
      totalCount: paletteAll.length,
      previewBirds: palettePreview,
    },
    insight,
    familySpotlight,
    singularLineages,
  };
}
