// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchDailyBird, isBotd } from '../src/composables/botd'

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
  vi.setSystemTime(new Date('2026-12-30T23:55:00Z'))
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  sessionStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('daily bird client', () => {
  it('uses the shared endpoint and marks only the selected serial for the UTC day', async () => {
    respond('2026-12-30')

    await expect(fetchDailyBird()).resolves.toEqual(bird)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/v1.0/birds/daily')
    expect(isBotd(418)).toBe(true)
    expect(isBotd(417)).toBe(false)

    vi.setSystemTime(new Date('2026-12-31T00:00:00Z'))
    expect(isBotd(418)).toBe(false)
  })

  it('ignores a cached response from an earlier UTC date', async () => {
    respond('2026-12-29')

    await expect(fetchDailyBird()).resolves.toBeNull()
    expect(isBotd(418)).toBe(false)
  })

  it('treats an empty catalog as no daily bird', async () => {
    respond('2026-12-30', null, 404)

    await expect(fetchDailyBird()).resolves.toBeNull()
    expect(isBotd(418)).toBe(false)
  })

  it('returns the bird when session storage is unavailable', async () => {
    respond('2026-12-30')
    vi.stubGlobal('sessionStorage', {
      setItem() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
      getItem: () => null,
    })

    await expect(fetchDailyBird()).resolves.toEqual(bird)
    expect(isBotd(418)).toBe(false)
  })
})
