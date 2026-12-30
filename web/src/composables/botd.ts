import type { Bird } from '~/types/common'

const STORAGE_KEY = 'featherbase-daily-bird'

interface BotdEntry { serial: number, date: string }

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

export async function fetchDailyBird(): Promise<Bird | null> {
  const response = await fetch('/v1.0/birds/daily')
  if (!response.ok)
    return null

  const { success, day, data } = await response.json()
  // The service worker can fall back to an older response when offline.
  if (!success || day !== todayKey() || !data?.serialNumber)
    return null

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ serial: data.serialNumber, date: day }))
  }
  catch {}

  return data
}

export function isBotd(serialNumber: number): boolean {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw)
      return false
    const entry: BotdEntry = JSON.parse(raw)
    return entry.date === todayKey() && entry.serial === serialNumber
  }
  catch {
    return false
  }
}
