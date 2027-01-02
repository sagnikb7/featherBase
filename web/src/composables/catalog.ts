import { buildCatalogIndex, searchCatalog } from '../../../src/services/catalog.js'
import * as facets from '../../../src/services/discoverFacets.js'
import { resolveAssetUrls } from '../utils/assetUrls'
import type { ActiveFilterLens, Bird, BirdListEntry } from '~/types/common'

interface BirdQuery {
  page?: number
  size?: number
  search?: string
  [filter: string]: string | number | undefined
}

interface BirdPage {
  data: BirdListEntry[]
  lens?: ActiveFilterLens
  pagination: { page: number, total: number, hasNext: boolean }
}

const ALLOWED_VALUES: Record<string, string[]> = {
  palette: facets.VALID_PALETTE_SLUGS,
  dietGuild: facets.VALID_DIET_GUILDS,
  movement: facets.VALID_MOVEMENTS,
  iucn: facets.VALID_IUCN,
  bodySize: facets.VALID_SIZES,
  hotspot: facets.VALID_HOTSPOTS,
  rarity: facets.VALID_RARITIES,
  habitatRealm: facets.VALID_HABITAT_REALMS,
}

type CatalogRecord = Pick<Bird, 'serialNumber'> & { image?: string, imageStatus?: string }

const dataUrl = (file: string) => resolveAssetUrls(import.meta.env).data + file

async function fetchData(file: string) {
  const response = await fetch(dataUrl(file))
  if (!response.ok)
    throw new Error('Could not load the bird data')
  return response.json()
}

/** Downloads a data file once per page load. A failed download is tried again on the next call. */
function once<T>(load: () => Promise<T>) {
  let result: Promise<T> | undefined
  return () => {
    result ??= load().catch((error) => {
      result = undefined
      throw error
    })
    return result
  }
}

/** Short fields of every bird, for search, lists, and the home page. */
export const loadCatalog = once(async () => {
  const birds: CatalogRecord[] = await fetchData('catalog.json')
  return buildCatalogIndex(birds.map(({ image, ...bird }) => ({
    ...bird,
    thumbnail: image ? { file: image } : null,
  })))
})

/** Everything shown on the page of every bird, by serial number. */
export const loadBirds = once(async () => {
  const birds: Bird[] = await fetchData('birds.json')
  return new Map(birds.map(bird => [bird.serialNumber, bird]))
})

/**
 * Everything shown on one bird's page. The service worker saves the file with all birds after the
 * first page has loaded; until then this downloads only the bird that is needed.
 */
export async function loadBird(serial: number): Promise<Bird | undefined> {
  const allSaved = await globalThis.caches?.match(dataUrl('birds.json')).catch(() => undefined)
  if (!allSaved) {
    try {
      return await fetchData(`birds/${serial}.json`)
    }
    catch {
      if (!(await loadCatalog()).bySerial.has(serial))
        return undefined
    }
  }
  return (await loadBirds()).get(serial)
}

export async function queryBirds({ page, size, search, ...filters }: BirdQuery): Promise<BirdPage> {
  const query: Record<string, string | undefined> = {}
  for (const [key, raw] of Object.entries(filters)) {
    const value = String(raw ?? '').trim()
    const allowed = ALLOWED_VALUES[key]
    query[key] = (allowed ? value.toLowerCase() : value) || undefined
    // Filters come from the address bar, so they can hold anything.
    if (query[key] && allowed && !allowed.includes(query[key]))
      throw new Error('Failed to fetch birds data')
  }
  return searchCatalog(await loadCatalog(), { ...query, page, size, search }) as BirdPage
}
