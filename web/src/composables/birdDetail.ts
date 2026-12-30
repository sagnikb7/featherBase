import type { Bird, BirdListEntry, SingleBirdResponse } from '~/types/common'

interface CatalogPage {
  success: boolean
  data: BirdListEntry[]
  pagination: { totalPages: number }
}

export type BirdDirection = -1 | 1
export type BirdNavigationStatus = 'ready' | 'loading' | 'end' | 'error'

let preparedBird: Bird | null = null

export function takePreparedBird(serial: number) {
  const bird = preparedBird
  preparedBird = null
  return bird?.serialNumber === serial ? bird : null
}

export async function fetchBirdDetail(serial: number, signal: AbortSignal) {
  const response = await fetch(`/v1.0/birds/${serial}`, { signal })
  if (!response.ok)
    throw new Error('Could not load species')
  const result: SingleBirdResponse = await response.json()
  if (!result.success || !result.data?.name)
    return null
  return result.neighbors ? { ...result.data, neighbors: result.neighbors } : result.data
}

async function fetchCatalogPage(page: number, signal: AbortSignal): Promise<CatalogPage> {
  const response = await fetch(`/v1.0/birds?page=${page}&size=100`, { signal })
  if (!response.ok)
    throw new Error('Could not read the catalog')
  const catalog: CatalogPage = await response.json()
  if (!catalog.success)
    throw new Error('Could not read the catalog')
  return catalog
}

async function findNeighborSerial(serial: number, direction: BirdDirection, signal: AbortSignal) {
  const firstPage = await fetchCatalogPage(1, signal)
  let candidate: BirdListEntry | undefined
  let low = 1
  let high = firstPage.pagination.totalPages
  while (low <= high) {
    const page = Math.floor((low + high) / 2)
    const { data } = page === 1 ? firstPage : await fetchCatalogPage(page, signal)
    const entry = direction === 1
      ? data.find(bird => bird.serialNumber > serial)
      : data.findLast(bird => bird.serialNumber < serial)
    if (entry)
      candidate = entry
    if (direction === 1 ? entry : !entry)
      high = page - 1
    else
      low = page + 1
  }
  return candidate?.serialNumber
}

export async function prepareAdjacentBird(serial: number, direction: BirdDirection, signal: AbortSignal, knownNeighbor?: number | null) {
  if (knownNeighbor === null)
    return null

  const adjacent = knownNeighbor ?? serial + direction
  if (adjacent < 1)
    return null

  let next = await fetchBirdDetail(adjacent, signal)
  if (!next) {
    const neighbor = await findNeighborSerial(serial, direction, signal)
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
