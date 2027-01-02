import path from 'path';
import { readdir, readFile, stat } from 'fs/promises';
import config from '#config';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const LOOPBACK_IPS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const LOCAL_DOC_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "script-src-attr 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https://featherbase.netlify.app",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join('; ');

function extractHostName(rawHost = '') {
  const trimmed = String(rawHost).trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    return end !== -1 ? trimmed.slice(0, end + 1) : trimmed;
  }
  return trimmed.split(':')[0];
}

function hasProxyHeaders(headers = {}) {
  return Boolean(
    headers['x-forwarded-for']
    || headers['x-forwarded-host']
    || headers['x-real-ip']
    || headers.forwarded,
  );
}

export function isLocalPipelineRequest(
  req,
  {
    env = config.get('env'),
    isNetlify = Boolean(process.env.NETLIFY),
    allowDockerLoopback = config.get('enablePipelineDoc'),
  } = {},
) {
  if (isNetlify) return false;
  if (hasProxyHeaders(req.headers)) return false;

  const host = extractHostName(req.headers?.host || req.hostname || '');
  if (!LOOPBACK_HOSTS.has(host)) return false;

  if (allowDockerLoopback) return true;
  if (env === 'production') return false;

  const remoteAddress = req.socket?.remoteAddress || req.ip || '';
  return LOOPBACK_IPS.has(remoteAddress);
}

const SAFE_WIKI_FILENAME = /^\d{4}-[a-z0-9_.-]+\.md$/i;
const SAFE_PIPELINE_ASSET = /^[a-z0-9_-]+\.(?:css|js)$/i;

function normalizeColorList(colors) {
  const raw = Array.isArray(colors) ? colors : (typeof colors === 'string' ? colors.split(',') : []);
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const key = String(item ?? '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

function incrementCount(map, key) {
  const k = key || 'Unknown';
  map.set(k, (map.get(k) || 0) + 1);
}

function mapToSortedArray(map) {
  return [...map.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function detectSimilarOrders(orderNames) {
  const pairs = [];
  const sorted = [...orderNames].sort();
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const a = sorted[i];
      const b = sorted[j];
      const prefixA = a.toLowerCase().slice(0, 7);
      const prefixB = b.toLowerCase().slice(0, 7);
      if (prefixA.length >= 6 && prefixA === prefixB) {
        pairs.push([a, b]);
      }
    }
  }
  return pairs;
}

export function buildCatalogSummary(birds = [], wikiFiles = []) {
  const wikiBySerial = new Map();
  for (const f of wikiFiles) {
    const match = f.filename.match(/^(\d{4})-/);
    if (match) wikiBySerial.set(Number.parseInt(match[1], 10), f.filename);
  }

  const orderMap = new Map();
  const colorMap = new Map();
  const iucnMap = new Map();
  const seasonalityMap = new Map();
  const sizeMap = new Map();
  const missingWiki = [];

  for (const bird of birds) {
    const serial = Number(bird.serialNumber);
    const orderName = String(bird.order || 'Unknown').trim();
    const familyName = String(bird.family || 'Unknown').trim();
    const groupName = String(bird.commonGroup || 'Unknown').trim();
    const iucn = String(bird.iucnStatus || 'Unknown').trim();
    const seasonality = String(bird.seasonalityInIndia || bird.migrationStatus || 'Unknown').trim();
    const size = String(bird.size || 'Unknown').trim().toLowerCase();
    const colors = normalizeColorList(bird.colors);
    const wikiFile = wikiBySerial.get(serial) || null;

    if (!wikiFile) {
      missingWiki.push({ serial, name: bird.name, scientificName: bird.scientificName });
    }

    incrementCount(iucnMap, iucn);
    incrementCount(seasonalityMap, seasonality);
    incrementCount(sizeMap, size);

    for (const c of colors) {
      const entry = colorMap.get(c) || { color: c, count: 0, sampleSerials: [] };
      entry.count += 1;
      if (entry.sampleSerials.length < 6) entry.sampleSerials.push(serial);
      colorMap.set(c, entry);
    }

    if (!orderMap.has(orderName)) {
      orderMap.set(orderName, { name: orderName, count: 0, families: new Map() });
    }
    const orderNode = orderMap.get(orderName);
    orderNode.count += 1;

    if (!orderNode.families.has(familyName)) {
      orderNode.families.set(familyName, { name: familyName, count: 0, groups: new Map() });
    }
    const familyNode = orderNode.families.get(familyName);
    familyNode.count += 1;

    if (!familyNode.groups.has(groupName)) {
      familyNode.groups.set(groupName, { name: groupName, count: 0, species: [] });
    }
    const groupNode = familyNode.groups.get(groupName);
    groupNode.count += 1;
    groupNode.species.push({
      serialNumber: serial,
      name: bird.name,
      scientificName: bird.scientificName,
      iucnStatus: iucn,
      seasonality,
      size,
      colors,
      wikiFile,
    });
  }

  const taxonomyTree = [...orderMap.values()]
    .map((o) => ({
      name: o.name,
      count: o.count,
      families: [...o.families.values()]
        .map((f) => ({
          name: f.name,
          count: f.count,
          groups: [...f.groups.values()]
            .map((g) => ({
              name: g.name,
              count: g.count,
              species: g.species.sort((a, b) => a.serialNumber - b.serialNumber),
            }))
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const colors = [...colorMap.values()].sort((a, b) => b.count - a.count || a.color.localeCompare(b.color));
  const rareColors = colors.filter((c) => c.count <= 2);
  const similarOrders = detectSimilarOrders([...orderMap.keys()]);

  const familyCount = taxonomyTree.reduce((sum, o) => sum + o.families.length, 0);
  const groupCount = taxonomyTree.reduce(
    (sum, o) => sum + o.families.reduce((fSum, f) => fSum + f.groups.length, 0),
    0,
  );

  return {
    snapshotCount: birds.length,
    counts: {
      species: birds.length,
      orders: taxonomyTree.length,
      families: familyCount,
      commonGroups: groupCount,
      colors: colors.length,
      wikiArchived: wikiFiles.length,
    },
    taxonomyTree,
    colors,
    iucn: mapToSortedArray(iucnMap),
    seasonality: mapToSortedArray(seasonalityMap),
    sizes: mapToSortedArray(sizeMap),
    healthFlags: {
      similarOrders: similarOrders.map(([a, b]) => ({
        orders: [a, b],
        counts: [orderMap.get(a)?.count || 0, orderMap.get(b)?.count || 0],
      })),
      rareColors,
      missingWiki: missingWiki.sort((a, b) => a.serial - b.serial),
    },
  };
}

async function listWikiArchiveFiles(wikiDir) {
  try {
    const entries = await readdir(wikiDir);
    const mdFiles = entries.filter((name) => SAFE_WIKI_FILENAME.test(name)).sort();
    const files = await Promise.all(
      mdFiles.map(async (filename) => {
        const info = await stat(path.join(wikiDir, filename));
        const match = filename.match(/^(\d{4})-(.+)\.md$/);
        const serial = match ? Number.parseInt(match[1], 10) : null;
        const slug = match ? match[2] : filename.replace(/\.md$/i, '');
        return { filename, serial, slug, bytes: info.size };
      }),
    );
    return files;
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

export default function registerLocalPipelineDoc(app, rootDir = process.cwd()) {
  const htmlPath = path.join(rootDir, 'docs/pipeline-explainer.html');
  const assetsDir = path.join(rootDir, 'docs/pipeline');
  const wikiDir = path.join(rootDir, 'DataCollector/wiki_archive');
  const dumpPath = path.join(rootDir, 'data/local-dump/latest/birds.json');
  const glossaryPath = path.join(rootDir, 'data/taxonomy_glossary.json');

  const guardLocal = (req, res) => {
    if (!isLocalPipelineRequest(req)) {
      res.status(404).json({ status: false, message: 'Not found' });
      return false;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return true;
  };

  app.get(['/pipeline', '/pipeline-explainer.html'], async (req, res, next) => {
    if (!guardLocal(req, res)) return;
    if ((req.originalUrl || '').split('?')[0] === '/pipeline/') {
      res.redirect(302, '/pipeline');
      return;
    }

    try {
      const html = await readFile(htmlPath, 'utf8');
      res.setHeader('Content-Security-Policy', LOCAL_DOC_CSP);
      res.type('html').status(200).send(html);
    } catch (err) {
      next(err);
    }
  });

  app.get('/pipeline/:filename', async (req, res, next) => {
    if (!guardLocal(req, res)) return;

    const filename = String(req.params.filename || '');
    if (!SAFE_PIPELINE_ASSET.test(filename)) {
      res.status(404).json({ status: false, message: 'Not found' });
      return;
    }

    try {
      const content = await readFile(path.join(assetsDir, filename), 'utf8');
      const contentType = filename.endsWith('.css')
        ? 'text/css; charset=utf-8'
        : 'text/javascript; charset=utf-8';
      res.type(contentType).status(200).send(content);
    } catch (err) {
      if (err.code === 'ENOENT') {
        res.status(404).json({ status: false, message: 'Pipeline asset not found' });
        return;
      }
      next(err);
    }
  });

  app.get('/pipeline/api/wiki-archive', async (req, res, next) => {
    if (!guardLocal(req, res)) return;

    try {
      const files = await listWikiArchiveFiles(wikiDir);
      res.status(200).json({ count: files.length, files });
    } catch (err) {
      next(err);
    }
  });

  app.get('/pipeline/api/wiki-archive/:filename', async (req, res, next) => {
    if (!guardLocal(req, res)) return;

    const filename = String(req.params.filename || '');
    if (!SAFE_WIKI_FILENAME.test(filename)) {
      res.status(400).json({ status: false, message: 'Invalid filename' });
      return;
    }

    try {
      const content = await readFile(path.join(wikiDir, filename), 'utf8');
      res.type('text/plain; charset=utf-8').status(200).send(content);
    } catch (err) {
      if (err.code === 'ENOENT') {
        res.status(404).json({ status: false, message: 'Wiki archive file not found' });
        return;
      }
      next(err);
    }
  });

  app.get('/pipeline/api/catalog-summary', async (req, res, next) => {
    if (!guardLocal(req, res)) return;

    try {
      const [rawBirds, wikiFiles, rawGlossary] = await Promise.all([
        readFile(dumpPath, 'utf8'),
        listWikiArchiveFiles(wikiDir),
        readFile(glossaryPath, 'utf8').catch(() => null),
      ]);
      const birds = JSON.parse(rawBirds);
      const summary = buildCatalogSummary(birds, wikiFiles);
      if (rawGlossary) {
        const parsedGlossary = JSON.parse(rawGlossary);
        summary.glossary = {
          orders: parsedGlossary.orders || {},
          families: parsedGlossary.families || {},
        };
      }
      res.status(200).json(summary);
    } catch (err) {
      if (err.code === 'ENOENT') {
        res.status(404).json({ status: false, message: 'Local dump birds.json not found — run pnpm db:sync-local' });
        return;
      }
      next(err);
    }
  });
}
