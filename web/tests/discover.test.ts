// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DISCOVER_REFRESH_INTERVAL_MS, fetchDailyDiscover, getCachedDailyDiscover } from '../src/composables/discover'

const sampleDiscover = {
  day: '2027-01-02',
  totalSpecies: 650,
  palette: {
    slug: 'sapphire',
    title: 'Sapphire, Cobalt & Violet',
    subtitle: 'Rollers, kingfishers, and pittas',
    colors: ['blue', 'violet'],
    totalCount: 15,
    previewBirds: [],
  },
  insight: {
    themeId: 'diet',
    eyebrow: 'Field Insight',
    title: 'What Fuels Indian Birds?',
    headline: '78% include insects.',
    footnote: 'Multi-guild.',
    bars: [],
  },
  familySpotlight: null,
  singularLineages: [],
}

const fetchMock = vi.fn()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-02T12:00:00Z'))
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('daily discover client cache', () => {
  it('caches today UTC payload in localStorage and invalidates at UTC midnight', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({
      success: true,
      day: '2027-01-02',
      data: sampleDiscover,
    }))

    await expect(fetchDailyDiscover()).resolves.toEqual(sampleDiscover)
    expect(getCachedDailyDiscover()).toEqual({ data: sampleDiscover, isFresh: true })

    vi.setSystemTime(new Date(Date.now() + DISCOVER_REFRESH_INTERVAL_MS + 1000))
    expect(getCachedDailyDiscover()).toEqual({ data: sampleDiscover, isFresh: false })

    vi.setSystemTime(new Date('2027-01-03T00:00:00Z'))
    expect(getCachedDailyDiscover()).toBeNull()
  })

  it('rejects a stale offline response from an earlier UTC date', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({
      success: true,
      day: '2027-01-01',
      data: { ...sampleDiscover, day: '2027-01-01' },
    }))

    await expect(fetchDailyDiscover()).resolves.toBeNull()
    expect(getCachedDailyDiscover()).toBeNull()
  })
})
