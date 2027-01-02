import { baseUrl } from './apiBase'
import type { Bird, BirdListEntry, SingleBirdResponse } from '~/types/common'

interface CatalogPage {
  success: boolean
  data: BirdListEntry[]
  pagination: { totalPages: number }
}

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

export async function fetchBirdDetail(serial: number, signal: AbortSignal) {
  const response = await fetch(`${baseUrl}/v1.0/birds/${serial}`, { signal })
  if (!response.ok)
    throw new Error('Could not load species')
  const result: SingleBirdResponse = await response.json()
  if (!result.success || !result.data?.name)
    return null
  return {
    ...result.data,
    ...(result.neighbors && { neighbors: result.neighbors }),
    ...(result.taxonomyCounts && { taxonomyCounts: result.taxonomyCounts }),
    ...(result.taxonomyMeta && { taxonomyMeta: result.taxonomyMeta }),
  }
}

async function fetchCatalogPage(page: number, signal: AbortSignal): Promise<CatalogPage> {
  const response = await fetch(`${baseUrl}/v1.0/birds?page=${page}&size=100`, { signal })
  if (!response.ok)
    throw new Error('Could not read the catalog')
  const catalog: CatalogPage = await response.json()
  if (!catalog.success)
    throw new Error('Could not read the catalog')
  return catalog
}

async function findNeighborSerial(serial: number, direction: BirdDirection, readPage: (page: number) => Promise<CatalogPage>) {
  const firstPage = await readPage(1)
  const closestIn = (data: BirdListEntry[]) => direction === 1
    ? data.find(bird => bird.serialNumber > serial)
    : data.findLast(bird => bird.serialNumber < serial)

  // If page one reaches past this species, it contains every possible closer neighbor.
  if (firstPage.data.some(bird => bird.serialNumber > serial))
    return closestIn(firstPage.data)?.serialNumber

  let candidate: BirdListEntry | undefined
  let low = 1
  let high = firstPage.pagination.totalPages
  while (low <= high) {
    const page = Math.floor((low + high) / 2)
    const { data } = page === 1 ? firstPage : await readPage(page)
    const entry = closestIn(data)
    if (entry)
      candidate = entry
    if (direction === 1 ? entry : !entry)
      high = page - 1
    else
      low = page + 1
  }
  return candidate?.serialNumber
}

export async function resolveBirdNeighbors(serial: number, signal: AbortSignal) {
  const pages = new Map<number, Promise<CatalogPage>>()
  function readPage(page: number) {
    const response = pages.get(page) ?? fetchCatalogPage(page, signal)
    pages.set(page, response)
    return response
  }

  const [previous, next] = await Promise.all([
    findNeighborSerial(serial, -1, readPage),
    findNeighborSerial(serial, 1, readPage),
  ])
  return { previous: previous ?? null, next: next ?? null }
}

export async function prepareAdjacentBird(serial: number, direction: BirdDirection, signal: AbortSignal, knownNeighbor?: number | null) {
  if (knownNeighbor === null)
    return null

  const adjacent = knownNeighbor ?? serial + direction
  if (adjacent < 1)
    return null

  let next = await fetchBirdDetail(adjacent, signal)
  if (!next) {
    const neighbor = await findNeighborSerial(serial, direction, page => fetchCatalogPage(page, signal))
    if (neighbor === undefined)
      return null
    next = await fetchBirdDetail(neighbor, signal)
    if (!next)
      throw new Error('The catalog changed while loading the neighboring species')
  }
  signal.throwIfAborted()
  preparedBird = next
  return next.serialNumber
}
