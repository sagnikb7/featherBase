// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOTD_REFRESH_INTERVAL_MS, fetchDailyBird, getCachedDailyBird, isBotd } from '../src/composables/botd'

const bird = { serialNumber: 418, name: 'Osprey' }
const fetchMock = vi.fn()

function respond(day: string, data: typeof bird | null = bird, status = 200) {
  fetchMock.mockResolvedValueOnce(new Response(
    JSON.stringify({ success: status === 200, day, data }),
    { status },
  ))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-30T23:00:00Z'))
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('daily bird client', () => {
  it('uses the shared endpoint, caches full bird in localStorage, and expires at UTC midnight', async () => {
    respond('2026-12-30')

    await expect(fetchDailyBird()).resolves.toEqual(bird)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/v1.0/birds/daily')
    expect(isBotd(418)).toBe(true)
    expect(isBotd(417)).toBe(false)

    // Fresh cache hit within refresh interval
    expect(getCachedDailyBird()).toEqual({ bird, isFresh: true })

    // Stale after refresh interval (still usable for instant paint)
    vi.setSystemTime(new Date(Date.now() + BOTD_REFRESH_INTERVAL_MS + 1000))
    expect(getCachedDailyBird()).toEqual({ bird, isFresh: false })

    // Expired at UTC midnight
    vi.setSystemTime(new Date('2026-12-31T00:00:00Z'))
    expect(isBotd(418)).toBe(false)
    expect(getCachedDailyBird()).toBeNull()
  })

  it('ignores a cached response from an earlier UTC date', async () => {
    respond('2026-12-29')

    await expect(fetchDailyBird()).resolves.toBeNull()
    expect(isBotd(418)).toBe(false)
    expect(getCachedDailyBird()).toBeNull()
  })

  it('treats an empty catalog as no daily bird', async () => {
    respond('2026-12-30', null, 404)

    await expect(fetchDailyBird()).resolves.toBeNull()
    expect(isBotd(418)).toBe(false)
  })

  it('returns the bird when localStorage is unavailable', async () => {
    respond('2026-12-30')
    vi.stubGlobal('localStorage', {
      setItem() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
      getItem: () => null,
    })

    await expect(fetchDailyBird()).resolves.toEqual(bird)
    expect(isBotd(418)).toBe(false)
    expect(getCachedDailyBird()).toBeNull()
  })
})
