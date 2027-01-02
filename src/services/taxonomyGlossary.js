import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ORDER_ALIASES = {
  pteroclidiformes: 'Pterocliformes',
};

const ORDER_GLOSSARY = {
  Anseriformes: {
    commonName: 'Waterfowl',
    summary: 'Web-footed aquatic birds with broad bills adapted for swimming, diving, filter-feeding, or grazing.',
  },
  Galliformes: {
    commonName: 'Landfowl',
    summary: 'Heavy-bodied ground-feeding birds with strong legs and rounded wings, including pheasants and quails.',
  },
  Podargiformes: {
    commonName: 'Frogmouths',
    summary: 'Nocturnal forest birds with wide, hooked bills and cryptic bark-like plumage for daytime camouflage.',
  },
  Caprimulgiformes: {
    commonName: 'Nightjars',
    summary: 'Crepuscular and nocturnal aerial insectivores with wide gapes, long wings, and cryptic plumage.',
  },
  Apodiformes: {
    commonName: 'Swifts and treeswifts',
    summary: 'Master aerial flyers with scythe-shaped wings and tiny feet, spending most of their lives on the wing.',
  },
  Otidiformes: {
    commonName: 'Bustards',
    summary: 'Large terrestrial birds of open grasslands and semi-deserts with strong legs and stately posture.',
  },
  Cuculiformes: {
    commonName: 'Cuckoos',
    summary: 'Slender arboreal and ground birds spanning vocal brood parasites as well as nest-building coucals.',
  },
  Pterocliformes: {
    commonName: 'Sandgrouse',
    summary: 'Compact desert and steppe seed-eaters famed for carrying water to chicks in absorbent belly feathers.',
  },
  Columbiformes: {
    commonName: 'Pigeons and doves',
    summary: 'Plump, fast-flying seed- and fruit-eaters that nourish nestlings on nutrient-rich crop milk.',
  },
  Gruiformes: {
    commonName: 'Cranes, rails, and allies',
    summary: 'Wetland and grassland birds ranging from secretive marsh rails and finfoots to tall, trumpeting cranes.',
  },
  Podicipediformes: {
    commonName: 'Grebes',
    summary: 'Foot-propelled diving waterbirds with lobed toes set far back on the body and dense waterproof plumage.',
  },
  Phoenicopteriformes: {
    commonName: 'Flamingos',
    summary: 'Tall, gregarious waders with uniquely bent filter-feeding bills held upside down in shallow lagoons.',
  },
  Charadriiformes: {
    commonName: 'Shorebirds, gulls, and terns',
    summary: 'Diverse coastal, wetland, and marine birds including plovers, sandpipers, jacanas, gulls, and terns.',
  },
  Phaethontiformes: {
    commonName: 'Tropicbirds',
    summary: 'Graceful tropical seabirds with gleaming white plumage, plunge-diving habits, and long tail streamers.',
  },
  Gaviiformes: {
    commonName: 'Divers',
    summary: 'Powerful northern aquatic birds with dagger-like bills specialized for pursuing fish underwater.',
  },
  Procellariiformes: {
    commonName: 'Tube-nosed seabirds',
    summary: 'True oceanic wanderers—albatrosses, shearwaters, and storm-petrels—with tubular salt-excreting nostrils.',
  },
  Ciconiiformes: {
    commonName: 'Storks',
    summary: 'Large, long-legged, voiceless wading birds with heavy bills that soar effortlessly on thermal currents.',
  },
  Suliformes: {
    commonName: 'Cormorants, boobies, and allies',
    summary: 'Aquatic fish-hunters spanning diving cormorants and darters, plunge-diving boobies, and frigatebirds.',
  },
  Pelecaniformes: {
    commonName: 'Pelicans, herons, and ibises',
    summary: 'Medium to massive waterbirds adapted for wading, stalking, or pouch-netting prey across wetlands.',
  },
  Accipitriformes: {
    commonName: 'Hawks, eagles, and vultures',
    summary: 'Diurnal raptors with hooked bills, keen vision, and powerful talons—or specialized for soaring carrion.',
  },
  Strigiformes: {
    commonName: 'Owls',
    summary: 'Mostly nocturnal raptors with forward-facing eyes, sound-focusing facial discs, and silent flight.',
  },
  Trogoniformes: {
    commonName: 'Trogons',
    summary: 'Colorful, quiet forest canopy birds with heterodactyl toes that sally after insects and fruit.',
  },
  Bucerotiformes: {
    commonName: 'Hornbills and hoopoes',
    summary: 'Cavity-nesting birds noted for distinctive bills, from casque-topped hornbills to crested hoopoes.',
  },
  Coraciiformes: {
    commonName: 'Rollers, kingfishers, and bee-eaters',
    summary: 'Brightly plumaged sit-and-wait hunters with partially fused forward toes that plunge or sally for prey.',
  },
  Piciformes: {
    commonName: 'Woodpeckers, barbets, and allies',
    summary: 'Tree-dwelling zygodactyl birds including woodpeckers, fruit-loving barbets, and wax-eating honeyguides.',
  },
  Falconiformes: {
    commonName: 'Falcons',
    summary: 'Streamlined, high-speed diurnal raptors with pointed wings and a notched tomial tooth on the bill.',
  },
  Psittaciformes: {
    commonName: 'Parrots and parakeets',
    summary: 'Intelligent, social canopy birds with strongly curved bills, zygodactyl feet, and vivid plumage.',
  },
  Passeriformes: {
    commonName: 'Perching birds',
    summary: 'The largest avian order—songbirds and allies with gripping perching feet and complex vocal organs.',
  },
};

export const MONOTYPIC_INDIA_FAMILIES = new Set([
  'Ibidorhynchidae',
  'Dromadidae',
  'Pandionidae',
  'Upupidae',
  'Anhingidae',
  'Indicatoridae',
  'Heliornithidae',
  'Rostratulidae',
  'Haematopodidae',
  'Hemiprocnidae',
  'Megapodiidae',
  'Diomedeidae',
  'Hydrobatidae',
]);

let cachedGlossary = null;

export function sanitizeFamilySummary(raw = '') {
  if (!raw) return '';
  const cleaned = String(raw)
    .replace(
      /\s*(?:There\s+(?:are|is)|[A-Z][a-z]+\s+species\s+(?:have\s+been|are))\b[^.]*?\bin\s+India\b[^.]*\.?/gi,
      '',
    )
    .replace(/\s*India has the largest number of sandgrouse of any country\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

function resolveGlossaryPaths() {
  const cwdPath = path.resolve(process.cwd(), 'data/taxonomy_glossary.json');
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const relPath = path.resolve(moduleDir, '../../data/taxonomy_glossary.json');
  return [cwdPath, relPath];
}

function loadGlossary() {
  if (cachedGlossary) return cachedGlossary;

  let parsed = { orders: {}, families: {} };
  for (const candidate of resolveGlossaryPaths()) {
    try {
      parsed = JSON.parse(readFileSync(candidate, 'utf8'));
      break;
    } catch {
      // Try next fallback path.
    }
  }

  const familyByLower = new Map();
  for (const [name, entry] of Object.entries(parsed.families || {})) {
    const description = sanitizeFamilySummary(entry.summary || '');
    familyByLower.set(name.toLowerCase(), {
      name,
      order: entry.order || '',
      commonName: entry.commonName || '',
      description,
      wikipediaUrl: entry.wikipediaUrl || null,
    });
  }

  const orderByLower = new Map();
  const allOrderNames = new Set([
    ...Object.keys(ORDER_GLOSSARY),
    ...Object.keys(parsed.orders || {}),
  ]);

  for (const name of allOrderNames) {
    const rawOrder = parsed.orders?.[name] || {};
    const curated = ORDER_GLOSSARY[name] || { commonName: '', summary: '' };
    const familyNames = Array.isArray(rawOrder.families) ? rawOrder.families : [];
    const familyCommon = familyNames
      .map((f) => familyByLower.get(f.toLowerCase())?.commonName)
      .filter(Boolean);

    let lineageNote = '';
    if (familyCommon.length >= 1 && familyCommon.length <= 4) {
      lineageNote = ` Indian families: ${familyCommon.join(', ')}.`;
    } else if (familyNames.length > 4) {
      lineageNote = ` Spans ${familyNames.length} avian families in India.`;
    }

    orderByLower.set(name.toLowerCase(), {
      name,
      commonName: curated.commonName,
      description: `${curated.summary}${lineageNote}`.trim(),
      wikipediaUrl: rawOrder.wikipediaUrl || `https://en.wikipedia.org/wiki/${encodeURIComponent(name)}`,
    });
  }

  for (const [aliasLower, canonical] of Object.entries(ORDER_ALIASES)) {
    const target = orderByLower.get(canonical.toLowerCase());
    if (target) {
      orderByLower.set(aliasLower, { ...target, name: canonical });
    }
  }

  cachedGlossary = { familyByLower, orderByLower };
  return cachedGlossary;
}

export function getFamilyGlossary(familyName) {
  if (!familyName) return null;
  const { familyByLower } = loadGlossary();
  return familyByLower.get(String(familyName).trim().toLowerCase()) || null;
}

export function getOrderGlossary(orderName) {
  if (!orderName) return null;
  const { orderByLower } = loadGlossary();
  return orderByLower.get(String(orderName).trim().toLowerCase()) || null;
}

export function getTaxonomyMeta({ order, family } = {}) {
  return {
    order: getOrderGlossary(order),
    family: getFamilyGlossary(family),
  };
}

export function getEligibleSpotlightFamilies(familyCounts) {
  const { familyByLower } = loadGlossary();
  const eligible = [];
  for (const [familyLower, count] of familyCounts.entries()) {
    if (count < 4) continue;
    const meta = familyByLower.get(familyLower);
    if (!meta || meta.description.length < 80) continue;
    eligible.push({ ...meta, count });
  }
  return eligible.sort((a, b) => a.name.localeCompare(b.name));
}

export function firstSentence(text = '') {
  const match = String(text).match(/^[^.!?]+[.!?]/);
  return (match ? match[0] : String(text)).trim();
}

export function conciseParagraph(text = '', maxSentences = 2) {
  const sentences = String(text).match(/[^.!?]+[.!?]+/g);
  if (!sentences || sentences.length <= maxSentences) return String(text).trim();
  return sentences.slice(0, maxSentences).join(' ').trim();
}
