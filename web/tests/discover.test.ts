// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DISCOVER_REFRESH_INTERVAL_MS, fetchDailyDiscover, getCachedDailyDiscover } from '../src/composables/discover'
import { serveCatalog } from './serveCatalog'

const birds = [
  { serialNumber: 1, name: 'Brown Fish Owl', order: 'Strigiformes', family: 'Strigidae', commonGroup: 'Owls', colors: ['brown'], diet: ['fish'], rarity: 2, image: 'owl.jpg' },
  { serialNumber: 2, name: 'Indian Roller', order: 'Coraciiformes', family: 'Coraciidae', commonGroup: 'Rollers', colors: ['blue'], diet: ['insects'], rarity: 1 },
]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-02T12:00:00Z'))
  serveCatalog(birds)
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('daily discover', () => {
  it('builds today\'s UTC feed from the catalog, caches it, and drops it at UTC midnight', async () => {
    const data = await fetchDailyDiscover()
    expect(data).toMatchObject({ day: '2027-01-02', totalSpecies: 2 })
    expect(data?.insight.headline).toBeTruthy()
    expect(getCachedDailyDiscover()).toEqual({ data, isFresh: true })

    vi.setSystemTime(new Date(Date.now() + DISCOVER_REFRESH_INTERVAL_MS + 1000))
    expect(getCachedDailyDiscover()).toEqual({ data, isFresh: false })

    vi.setSystemTime(new Date('2027-01-03T00:00:00Z'))
    expect(getCachedDailyDiscover()).toBeNull()
    expect((await fetchDailyDiscover())?.day).toBe('2027-01-03')
  })
})
