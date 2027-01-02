import { countTaxonomy } from '../../../src/services/catalog.js'
import { getTaxonomyMeta } from '../../../src/services/taxonomyGlossary.js'
import { loadBirds, loadCatalog } from './catalog'
import type { Bird } from '~/types/common'

export type BirdDirection = -1 | 1
export type BirdNavigationStatus = 'ready' | 'loading' | 'end' | 'error'

export function birdLocationLinks(bestSeenAt?: Bird['bestSeenAt']) {
  const locations = Array.isArray(bestSeenAt) ? bestSeenAt : (bestSeenAt ?? '').split(',')
  const names = new Set(locations.map(location => location.trim()).filter(Boolean))
  return Array.from(names, name => ({
    name,
    href: `https://www.google.com/search?q=${encodeURIComponent(name)}`,
  }))
}

let preparedBird: Bird | null = null

export function takePreparedBird(serial: number) {
  const bird = preparedBird
  preparedBird = null
  return bird?.serialNumber === serial ? bird : null
}

export async function fetchBirdDetail(serial: number): Promise<Bird | null> {
  const [birds, catalog] = await Promise.all([loadBirds(), loadCatalog()])
  const bird = birds.get(serial)
  if (!bird)
    return null
  return {
    ...bird,
    neighbors: {
      previous: catalog.items.findLast(entry => entry.serialNumber < serial)?.serialNumber ?? null,
      next: catalog.items.find(entry => entry.serialNumber > serial)?.serialNumber ?? null,
    },
    taxonomyCounts: countTaxonomy(catalog, bird),
    taxonomyMeta: getTaxonomyMeta(bird),
  }
}

/** Hands a neighboring species to the next page, so it opens without a loading state. */
export async function prepareBird(serial: number) {
  const bird = await fetchBirdDetail(serial)
  if (!bird)
    throw new Error('The neighboring species is not in the catalog')
  preparedBird = bird
}
