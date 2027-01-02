import { toCompactBird } from '../../../src/services/catalog.js'
import { buildDailyDiscover } from '../../../src/services/discoverFacets.js'
import { loadCatalog } from './catalog'
import type { DailyDiscoverPayload } from '~/types/common'

const STORAGE_KEY = 'featherbase-daily-discover'
export const DISCOVER_REFRESH_INTERVAL_MS = 30 * 60 * 1000

interface DiscoverCacheEntry {
  date: string
  data: DailyDiscoverPayload
  fetchedAt?: number
}

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function readCache(): DiscoverCacheEntry | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw)
      return null
    const entry: DiscoverCacheEntry = JSON.parse(raw)
    if (entry.date !== todayKey() || !entry.data || entry.data.day !== todayKey())
      return null
    return entry
  }
  catch {
    return null
  }
}

export function getCachedDailyDiscover(): { data: DailyDiscoverPayload, isFresh: boolean } | null {
  const entry = readCache()
  if (!entry?.data)
    return null
  const age = typeof entry.fetchedAt === 'number' ? Date.now() - entry.fetchedAt : Number.POSITIVE_INFINITY
  return {
    data: entry.data,
    isFresh: age >= 0 && age < DISCOVER_REFRESH_INTERVAL_MS,
  }
}

export async function fetchDailyDiscover(): Promise<DailyDiscoverPayload | null> {
  const day = todayKey()
  const data: DailyDiscoverPayload | null = buildDailyDiscover(day, await loadCatalog(), toCompactBird)
  if (!data)
    return null

  try {
    const entry: DiscoverCacheEntry = {
      date: day,
      data,
      fetchedAt: Date.now(),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entry))
  }
  catch {}

  return data
}
