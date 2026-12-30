import path from 'path';
import { fileURLToPath } from 'url';
import { mkdir, writeFile } from 'fs/promises';
import { parseCatalogNumbers } from './catalogNumbers.js';
import { readCsvObjects } from './ebirdCsv.js';

const USER_AGENT = 'FeatherBaseCatalogBot/1.0 (https://featherbase.netlify.app)';
const MASTER_CSV_PATH = path.join(process.cwd(), 'DataCollector/india_birds_master.csv');
const ARCHIVE_DIR = path.join(process.cwd(), 'DataCollector/wiki_archive');

const SKIPPED_SECTIONS = new Set([
  'references', 'cited texts', 'citations', 'notes', 'footnotes', 'sources',
  'bibliography', 'further reading', 'external links', 'see also', 'gallery',
  'folklore', 'in culture', 'cultural depictions', 'cultural significance',
  'relationship with humans',
]);

export function extractInfoboxFacts(wikitext) {
  const boxMatch = /\{\{(?:speciesbox|taxobox|automatic taxobox|subspeciesbox)([\s\S]*?)\n\}\}/i.exec(wikitext);
  if (!boxMatch) return {};

  const body = boxMatch[1];
  const facts = {};
  const wantedKeys = ['name', 'genus', 'species', 'binomial', 'status', 'status_system', 'synonyms'];

  for (const key of wantedKeys) {
    const m = new RegExp(`\\|\\s*${key}\\s*=\\s*([^|\\n]+)`, 'i').exec(body);
    if (m) {
      const cleaned = m[1]
        .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
        .replace(/<ref[^/>]*\/>/gi, '')
        .replace(/''+/g, '')
        .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
        .trim();
      if (cleaned) facts[key] = cleaned;
    }
  }
  return facts;
}

function stripBalancedTemplates(text) {
  let result = '';
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '{' && text[i + 1] === '{') {
      depth += 1;
      i += 1;
    } else if (text[i] === '}' && text[i + 1] === '}' && depth > 0) {
      depth -= 1;
      i += 1;
    } else if (depth === 0) {
      result += text[i];
    }
  }
  return result;
}

function findMatchingDoubleBracketEnd(text, startAfterOpen) {
  let depth = 1;
  let i = startAfterOpen;
  while (i < text.length && depth > 0) {
    if (text[i] === '[' && text[i + 1] === '[') {
      depth += 1;
      i += 2;
    } else if (text[i] === ']' && text[i + 1] === ']') {
      depth -= 1;
      i += 2;
    } else {
      i += 1;
    }
  }
  return i;
}

function stripMediaAndCategoryLinks(text) {
  let result = '';
  let i = 0;
  while (i < text.length) {
    const isMediaLink = text[i] === '[' && text[i + 1] === '['
      && /^(?:File|Image|Category):/i.test(text.slice(i + 2));
    if (isMediaLink) {
      i = findMatchingDoubleBracketEnd(text, i + 2);
    } else {
      result += text[i];
      i += 1;
    }
  }
  return result;
}

export function cleanWikitextParagraphs(rawText) {
  const withUnits = rawText.replace(
    /\{\{(?:convert|cvt)\|([^|}]+)\|(?:-|–|to)\|([^|}]+)\|([^|}]+)[^}]*\}\}/gi,
    '$1–$2 $3',
  ).replace(
    /\{\{(?:convert|cvt)\|([^|}]+)\|([^|}]+)[^}]*\}\}/gi,
    '$1 $2',
  );

  const withoutRefsAndGalleries = withUnits
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<gallery[\s\S]*?<\/gallery>/gi, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^/>]*\/>/gi, '')
    .replace(/\{\|[\s\S]*?\|\}/g, '');

  const withoutMedia = stripMediaAndCategoryLinks(stripBalancedTemplates(withoutRefsAndGalleries));

  return withoutMedia
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/'''([^']+)'''/g, '**$1**')
    .replace(/''([^']+)''/g, '*$1*')
    .replace(/^File:[^\n]+$/gim, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l, idx, arr) => l !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')
    .trim();
}

function partitionWikitextSections(wikitext) {
  const sections = [];
  let currentTitle = 'Overview';
  let currentLevel = 2;
  let skipParentLevel = null;
  let buffer = [];

  const flush = () => {
    if (!SKIPPED_SECTIONS.has(currentTitle.toLowerCase())) {
      const cleaned = cleanWikitextParagraphs(buffer.join('\n'));
      if (cleaned) sections.push({ title: currentTitle, level: currentLevel, body: cleaned });
    }
    buffer = [];
  };

  for (const line of wikitext.split('\n')) {
    const heading = /^(={2,5})\s*(.+?)\s*\1\s*$/.exec(line.trim());
    if (!heading) {
      buffer.push(line);
    } else {
      flush();
      const level = heading[1].length;
      const title = heading[2].replace(/''+/g, '').trim();
      const underSkippedParent = skipParentLevel !== null && level > skipParentLevel;
      if (underSkippedParent) {
        currentTitle = 'references';
      } else {
        skipParentLevel = SKIPPED_SECTIONS.has(title.toLowerCase()) ? level : null;
        currentTitle = title;
      }
      currentLevel = level;
    }
  }
  flush();
  return sections;
}

function renderArchiveHeader(metadata, infobox) {
  const iucnSystem = infobox.status_system ? ` (${infobox.status_system})` : '';
  return [
    `# ${metadata.commonName} (*${metadata.scientificName}*)`,
    '',
    `- **Catalog Serial**: #${String(metadata.serialNumber).padStart(4, '0')}`,
    `- **Wikipedia Source**: ${metadata.wikipediaUrl}`,
    `- **Archived Date**: ${metadata.archivedDate}`,
    ...(metadata.ebirdSlug ? [`- **eBird Slug**: \`${metadata.ebirdSlug}\``] : []),
    ...(metadata.order
      ? [`- **Taxonomy (eBird)**: ${metadata.order} › ${metadata.family} (${metadata.commonGroup})`]
      : []),
    ...(infobox.status ? [`- **Wikipedia Infobox IUCN**: \`${infobox.status}\`${iucnSystem}`] : []),
    ...(metadata.indiaNotes ? [`- **India Checklist Notes**: ${metadata.indiaNotes}`] : []),
    '',
  ].join('\n');
}

export function convertWikipediaWikitextToMarkdown(wikitext, metadata) {
  const infobox = extractInfoboxFacts(wikitext);
  const sections = partitionWikitextSections(wikitext);
  const header = renderArchiveHeader(metadata, infobox);
  const body = sections
    .map((sec) => `${'#'.repeat(Math.min(sec.level, 4))} ${sec.title}\n\n${sec.body}`)
    .join('\n\n');
  return `${header}${body}\n`;
}

export function archiveFileName(serialNumber, scientificName) {
  const safeSci = scientificName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `${String(serialNumber).padStart(4, '0')}-${safeSci}.md`;
}

async function fetchSpeciesWikitext(pageSlug) {
  const query = `action=parse&page=${encodeURIComponent(pageSlug)}&prop=wikitext&redirects=1&format=json`;
  const resp = await fetch(`https://en.wikipedia.org/w/api.php?${query}`, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${pageSlug}`);
  const data = await resp.json();
  if (data.error) throw new Error(`${data.error.code}: ${data.error.info}`);
  return data.parse.wikitext['*'];
}

function pageSlugFromUrl(url) {
  const prefix = 'https://en.wikipedia.org/wiki/';
  return url.startsWith(prefix) ? decodeURIComponent(url.slice(prefix.length)) : url;
}

async function archiveSingleSpecies(serial, row, archivedDate) {
  const slug = pageSlugFromUrl(row.wikipedia_url);
  const wikitext = await fetchSpeciesWikitext(slug);
  const md = convertWikipediaWikitextToMarkdown(wikitext, {
    serialNumber: serial,
    commonName: row.common_name,
    scientificName: row.scientific_name,
    wikipediaUrl: row.wikipedia_url,
    ebirdSlug: row.ebird_slug,
    order: row.order,
    family: row.family,
    commonGroup: row.common_group,
    indiaNotes: row.india_notes,
    archivedDate,
  });

  const outFile = path.join(ARCHIVE_DIR, archiveFileName(serial, row.scientific_name));
  await writeFile(outFile, md, 'utf8');
  const relOut = `DataCollector/wiki_archive/${path.basename(outFile)}`;
  console.info(`  [archived] #${serial} ${row.common_name} → ${relOut} (${md.length} chars)`);
}

async function main() {
  let serials;
  try {
    serials = parseCatalogNumbers(process.argv[2], { allowSingle: true });
  } catch (err) {
    console.error(`[error] ${err.message}`);
    process.exit(1);
  }

  const masterRows = await readCsvObjects(MASTER_CSV_PATH);
  const masterMap = new Map(masterRows.map((r) => [Number(r.serial_number), r]));
  await mkdir(ARCHIVE_DIR, { recursive: true });
  const archivedDate = new Date().toISOString().split('T')[0];

  for (const serial of serials) {
    const row = masterMap.get(serial);
    if (!row) {
      console.warn(`  [skip] #${serial} not found in india_birds_master.csv`);
    } else {
      try {
        await archiveSingleSpecies(serial, row, archivedDate);
      } catch (err) {
        console.error(`  [failed]   #${serial} ${row.common_name} — ${err.message}`);
      }
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
