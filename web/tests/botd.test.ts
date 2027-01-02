// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Bird } from '../src/types/common'
import { assetsFetch, serveCatalog } from './serveCatalog'

const birds = [
  { serialNumber: 417, name: 'Black Kite', imageStatus: 'no_images_available' },
  { serialNumber: 418, name: 'Osprey' },
]
const osprey = birds[1]
let botd: typeof import('../src/composables/botd')

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-30T23:00:00Z'))
  vi.resetModules()
  botd = await import('../src/composables/botd')
  serveCatalog(birds)
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('daily bird', () => {
  it('never picks a bird without photos while another is available', async () => {
    for (let day = 1; day <= 8; day++) {
      vi.setSystemTime(new Date(Date.UTC(2027, 0, day)))
      expect((await botd.fetchDailyBird())?.name).toBe('Osprey')
    }
  })

  it('caches the full bird in localStorage and expires it at UTC midnight', async () => {
    await expect(botd.fetchDailyBird()).resolves.toEqual(osprey)
    expect(botd.isBotd(418)).toBe(true)
    expect(botd.isBotd(417)).toBe(false)
    expect(botd.getCachedDailyBird()).toEqual({ bird: osprey, isFresh: true })

    // Stale after the refresh interval, but still usable for instant paint.
    vi.setSystemTime(new Date(Date.now() + botd.BOTD_REFRESH_INTERVAL_MS + 1000))
    expect(botd.getCachedDailyBird()).toEqual({ bird: osprey, isFresh: false })

    vi.setSystemTime(new Date('2026-12-31T00:00:00Z'))
    expect(botd.isBotd(418)).toBe(false)
    expect(botd.getCachedDailyBird()).toBeNull()
  })

  it('treats an empty catalog as no daily bird, and a failed download as an error', async () => {
    serveCatalog([])
    await expect(botd.fetchDailyBird()).resolves.toBeNull()
    vi.resetModules()
    botd = await import('../src/composables/botd')
    assetsFetch.mockResolvedValueOnce(new Response(null, { status: 503 }))
    await expect(botd.fetchDailyBird()).rejects.toThrow()
    expect(botd.isBotd(418)).toBe(false)
  })

  it('returns the bird when localStorage is unavailable', async () => {
    vi.stubGlobal('localStorage', {
      setItem() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
      getItem: () => null,
    })

    await expect(botd.fetchDailyBird()).resolves.toEqual(osprey as Partial<Bird>)
    expect(botd.getCachedDailyBird()).toBeNull()
  })
})
