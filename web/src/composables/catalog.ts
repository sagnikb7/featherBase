import { buildCatalogIndex, searchCatalog } from '../../../src/services/catalog.js'
import * as facets from '../../../src/services/discoverFacets.js'
import { resolveAssetUrls } from '../utils/assetUrls'
import type { ActiveFilterLens, BirdListEntry } from '~/types/common'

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

async function fetchCatalog() {
  const response = await fetch(`${resolveAssetUrls(import.meta.env).data}catalog.json`)
  if (!response.ok)
    throw new Error('Could not load the catalog')
  const birds: { image?: string }[] = await response.json()
  return buildCatalogIndex(birds.map(({ image, ...bird }) => ({
    ...bird,
    thumbnail: image ? { file: image, cdn: null } : null,
  })))
}

let catalog: ReturnType<typeof fetchCatalog> | undefined

/** Downloads the catalog once per page load. A failed download is tried again on the next call. */
export function loadCatalog() {
  catalog ??= fetchCatalog().catch((error) => {
    catalog = undefined
    throw error
  })
  return catalog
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
