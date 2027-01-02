import {
  getBirdById,
  getBirdNeighbors,
  getDailyBird,
  getDailyDiscover,
  getAllBirds,
  getGroups,
  getCatalogTotal,
  getTaxonomyCounts,
  getTaxonomyMeta,
} from '#services/birdService.js';
import { fetchCatalogImage, isCatalogImage } from '#utils/catalogImage.js';

const CATALOG_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=3600';

const getBirdsController = async (req, res, next) => {
  try {
    const { id } = req.validated?.params || req.params;
    const [result, neighbors] = await Promise.all([
      getBirdById(id),
      getBirdNeighbors(Number(id)),
    ]);
    const taxonomyCounts = result ? await getTaxonomyCounts(result) : null;
    const taxonomyMeta = result ? getTaxonomyMeta(result) : null;
    if (result) res.set('Cache-Control', CATALOG_CACHE_CONTROL);
    res.json({
      success: !!result,
      data: result || {},
      ...(result && { neighbors, taxonomyCounts, taxonomyMeta }),
    });
  } catch (error) {
    next(error);
  }
};

const createUtcDailyController = (loadByDay) => async (_req, res, next) => {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const data = await loadByDay(day);
    res.set('Cache-Control', 'no-cache');
    return res.status(data ? 200 : 404).json({ success: !!data, day, data });
  } catch (error) {
    return next(error);
  }
};

const getDailyBirdController = createUtcDailyController(getDailyBird);
const getDailyDiscoverController = createUtcDailyController(getDailyDiscover);

const getAllBirdsController = async (req, res, next) => {
  try {
    const {
      page,
      size,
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
    } = req.validated?.query || req.query;

    const result = await getAllBirds({
      page: Number(page) || undefined,
      size: Number(size) || undefined,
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
    });

    res.set('Cache-Control', CATALOG_CACHE_CONTROL);
    res.json({
      success: true,
      data: result.data,
      ...(result.lens ? { lens: result.lens } : {}),
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

const getGroupsController = async (_req, res, next) => {
  try {
    const [groups, totalSpecies] = await Promise.all([getGroups(), getCatalogTotal()]);
    res.set('Cache-Control', CATALOG_CACHE_CONTROL);
    res.json({ success: true, totalSpecies, data: groups });
  } catch (error) {
    next(error);
  }
};

const imageProxyController = async (req, res) => {
  const { url } = req.query;
  const parsed = typeof url === 'string' ? URL.parse(url) : null;
  if (!parsed) return res.status(400).json({ error: 'A valid image URL is required' });
  if (!isCatalogImage(parsed)) return res.status(403).json({ error: 'Image URL not allowed' });

  try {
    const { status, contentType, body } = await fetchCatalogImage(parsed);
    if (status !== 200) return res.status(status).end();
    res.set('Content-Type', contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    return res.send(body);
  } catch {
    return res.status(502).json({ error: 'Could not load the catalog image' });
  }
};

export {
  getBirdsController,
  getDailyBirdController,
  getDailyDiscoverController,
  getAllBirdsController,
  getGroupsController,
  imageProxyController,
};
