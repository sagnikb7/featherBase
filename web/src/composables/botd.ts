import { baseUrl } from './apiBase'
import type { Bird } from '~/types/common'

const STORAGE_KEY = 'featherbase-daily-bird'
export const BOTD_REFRESH_INTERVAL_MS = 30 * 60 * 1000

interface BotdCacheEntry {
  serial: number
  date: string
  data?: Bird
  fetchedAt?: number
}

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function readCache(): BotdCacheEntry | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw)
      return null
    const entry: BotdCacheEntry = JSON.parse(raw)
    if (entry.date !== todayKey() || typeof entry.serial !== 'number')
      return null
    return entry
  }
  catch {
    return null
  }
}

export function getCachedDailyBird(): { bird: Bird, isFresh: boolean } | null {
  const entry = readCache()
  if (!entry?.data?.serialNumber)
    return null
  const age = typeof entry.fetchedAt === 'number' ? Date.now() - entry.fetchedAt : Number.POSITIVE_INFINITY
  return {
    bird: entry.data,
    isFresh: age >= 0 && age < BOTD_REFRESH_INTERVAL_MS,
  }
}

export async function fetchDailyBird(): Promise<Bird | null> {
  const response = await fetch(`${baseUrl}/v1.0/birds/daily`)
  if (!response.ok)
    return null

  const { success, day, data } = await response.json()
  // The service worker can fall back to an older response when offline.
  if (!success || day !== todayKey() || !data?.serialNumber)
    return null

  try {
    const entry: BotdCacheEntry = {
      serial: data.serialNumber,
      date: day,
      data,
      fetchedAt: Date.now(),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entry))
  }
  catch {}

  return data
}

export function isBotd(serialNumber: number): boolean {
  const entry = readCache()
  return entry !== null && entry.serial === serialNumber
}
