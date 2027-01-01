#!/usr/bin/env node
/**
 * Fetches Order and Family descriptions from Wikipedia's "List of birds of India"
 * (0 LLM tokens), writes data/taxonomy_glossary.json, and cross-checks against
 * data/local-dump/latest/birds.json.
 *
 * Usage:
 *   node src/scripts/fetch-taxonomy-glossary.js
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const WIKI_PAGE_URL = 'https://en.wikipedia.org/wiki/List_of_birds_of_India';
const WIKI_API_URL = [
  'https://en.wikipedia.org/w/api.php',
  '?action=parse&page=List_of_birds_of_India&prop=text&format=json',
].join('');
const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, 'data/taxonomy_glossary.json');
const DUMP_PATH = path.join(ROOT, 'data/local-dump/latest/birds.json');

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(Number.parseInt(h, 16)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripTags(html = '') {
  return decodeHtmlEntities(
    html
      .replace(/<sup[^>]*class="[^"]*reference[^"]*"[^>]*>[\s\S]*?<\/sup>/gi, '')
      .replace(/<span[^>]*class="[^"]*mw-editsection[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseTaxonomyFromWikiHtml(html) {
  const headingRe = [
    '<div class="mw-heading mw-heading([23])">[\\s\\S]*?<h[23][^>]*>([\\s\\S]*?)</h[23]>[\\s\\S]*?</div>',
    '|<h([23])[^>]*>([\\s\\S]*?)</h[23]>',
  ].join('');
  const headingPattern = new RegExp(headingRe, 'gi');
  const headings = [];
  let match;
  while ((match = headingPattern.exec(html)) !== null) {
    const level = Number(match[1] || match[3]);
    const inner = match[2] || match[4] || '';
    headings.push({ level, inner, start: match.index, end: match.index + match[0].length });
  }

  const orders = {};
  const families = {};

  for (let i = 0; i < headings.length; i += 1) {
    const h = headings[i];
    const nextStart = i + 1 < headings.length ? headings[i + 1].start : html.length;
    const sectionHtml = html.slice(h.end, nextStart);
    const commonName = stripTags(h.inner).replace(/\[edit\]$/i, '').trim();

    const pList = [...sectionHtml.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => stripTags(m[1]));
    const metaIdx = pList.findIndex((p) => /Order:\s*[A-Za-z]+/i.test(p) && /Family:\s*[A-Za-z]+/i.test(p));
    if (metaIdx === -1) continue;

    const metaText = pList[metaIdx];
    const orderMatch = metaText.match(/Order:\s*([A-Z][a-z]+)/);
    const familyMatch = metaText.match(/Family:\s*([A-Z][a-z]+)/);
    const orderName = orderMatch ? orderMatch[1] : null;
    const familyName = familyMatch ? familyMatch[1] : null;
    if (!orderName || !familyName) continue;

    const summary = pList.slice(metaIdx + 1).find((p) => p.length >= 25) || '';
    const wikiCountMatch = summary.match(/There\s+(?:are|is)\s+(\d+)\s+species/i);
    const wikiSpeciesCount = wikiCountMatch ? Number.parseInt(wikiCountMatch[1], 10) : null;

    if (!orders[orderName]) {
      orders[orderName] = {
        wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(orderName)}`,
        families: [],
        wikiSpeciesCount: 0,
        catalogCount: 0,
        inCatalog: false,
      };
    }
    if (!orders[orderName].families.includes(familyName)) {
      orders[orderName].families.push(familyName);
    }
    if (wikiSpeciesCount !== null) {
      orders[orderName].wikiSpeciesCount += wikiSpeciesCount;
    }

    families[familyName] = {
      order: orderName,
      commonName,
      summary,
      wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(familyName)}`,
      wikiSpeciesCount,
      catalogCount: 0,
      inCatalog: false,
    };
  }

  return { orders, families };
}

export function crossCheckWithCatalog(parsed, birds = []) {
  const catalogOrders = new Map();
  const catalogFamilies = new Map();

  for (const b of birds) {
    const o = String(b.order || '').trim();
    const f = String(b.family || '').trim();
    if (o) catalogOrders.set(o, (catalogOrders.get(o) || 0) + 1);
    if (f) catalogFamilies.set(f, (catalogFamilies.get(f) || 0) + 1);
  }

  const orders = { ...parsed.orders };
  const families = { ...parsed.families };

  const markCatalogMatches = (target, counts) => {
    for (const [key, count] of counts.entries()) {
      if (target[key]) {
        target[key].catalogCount = count;
        target[key].inCatalog = true;
      }
    }
  };
  markCatalogMatches(orders, catalogOrders);
  markCatalogMatches(families, catalogFamilies);

  const findMissingFromWiki = (catalogMap, wikiObj) => [...catalogMap.entries()]
    .filter(([name]) => !wikiObj[name])
    .map(([name, catalogCount]) => ({ name, catalogCount }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const ordersMissingFromWiki = findMissingFromWiki(catalogOrders, orders);
  const familiesMissingFromWiki = findMissingFromWiki(catalogFamilies, families);

  const wikiFamiliesNotYetInCatalog = Object.keys(families)
    .filter((f) => !catalogFamilies.has(f))
    .sort();

  const familyOrderMismatches = [];
  for (const b of birds) {
    const f = String(b.family || '').trim();
    const o = String(b.order || '').trim();
    if (f && o && families[f]?.order && families[f].order !== o) {
      const key = `${f}:${o}->${families[f].order}`;
      if (!familyOrderMismatches.some((m) => m.key === key)) {
        familyOrderMismatches.push({
          key,
          family: f,
          catalogOrder: o,
          wikiOrder: families[f].order,
        });
      }
    }
  }

  return {
    orders,
    families,
    report: {
      catalogSpecies: birds.length,
      catalogOrderCount: catalogOrders.size,
      catalogFamilyCount: catalogFamilies.size,
      wikiOrderCount: Object.keys(orders).length,
      wikiFamilyCount: Object.keys(families).length,
      ordersMissingFromWiki,
      familiesMissingFromWiki,
      wikiFamiliesNotYetInCatalogCount: wikiFamiliesNotYetInCatalog.length,
      wikiFamiliesNotYetInCatalog,
      familyOrderMismatches: familyOrderMismatches.map(({ key: _k, ...rest }) => rest),
    },
  };
}

async function main() {
  console.info('Fetching List of birds of India from MediaWiki API...');
  const res = await fetch(WIKI_API_URL, {
    headers: { 'User-Agent': 'FeatherBaseTaxonomyScript/1.0 (https://github.com/sagnikb7/featherBase)' },
  });
  if (!res.ok) {
    throw new Error(`Wikipedia API returned HTTP ${res.status}`);
  }
  const payload = await res.json();
  const html = payload?.parse?.text?.['*'];
  if (!html) {
    throw new Error('Unexpected MediaWiki API response (missing parse.text)');
  }

  const parsed = parseTaxonomyFromWikiHtml(html);
  const birds = JSON.parse(await readFile(DUMP_PATH, 'utf8'));
  const { orders, families, report } = crossCheckWithCatalog(parsed, birds);

  const output = {
    source: WIKI_PAGE_URL,
    fetchedAt: new Date().toISOString().slice(0, 10),
    snapshotSpeciesCount: birds.length,
    note: [
      'Order and Family descriptions extracted from Wikipedia List of birds of India (0 LLM tokens).',
      'Cross-checked against data/local-dump/latest/birds.json.',
    ].join(' '),
    orders,
    families,
    crossCheckReport: report,
  };

  await writeFile(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.info(`Wrote ${OUT_PATH}`);
  console.info(JSON.stringify({
    catalogOrders: report.catalogOrderCount,
    wikiOrders: report.wikiOrderCount,
    ordersMissingFromWiki: report.ordersMissingFromWiki,
    catalogFamilies: report.catalogFamilyCount,
    wikiFamilies: report.wikiFamilyCount,
    familiesMissingFromWiki: report.familiesMissingFromWiki,
    wikiFamiliesNotYetInCatalogCount: report.wikiFamiliesNotYetInCatalogCount,
    familyOrderMismatches: report.familyOrderMismatches,
  }, null, 2));
}

if (process.argv[1]?.endsWith('fetch-taxonomy-glossary.js')) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
