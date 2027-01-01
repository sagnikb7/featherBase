import { describe, expect, it } from 'vitest'
import {
  PLUMAGE_COLOR_HEX,
  PLUMAGE_FALLBACK_HEX,
  PLUMAGE_SWATCH_SNAPSHOT_COUNT,
  getPlumageSwatches,
} from '../src/utils/plumageColors'

describe('plumageColors', () => {
  it('tracks the 650-species snapshot count and covers all 29 known colors', () => {
    expect(PLUMAGE_SWATCH_SNAPSHOT_COUNT).toBe(650)
    expect(Object.keys(PLUMAGE_COLOR_HEX)).toHaveLength(29)
  })

  it('normalizes, deduplicates, and preserves order for array or comma-separated inputs', () => {
    const swatches = getPlumageSwatches(['  Buff ', 'black', 'BUFF', 'blue-grey'])
    expect(swatches).toEqual([
      { name: 'buff', label: 'Buff', hex: PLUMAGE_COLOR_HEX.buff, isKnown: true },
      { name: 'black', label: 'Black', hex: PLUMAGE_COLOR_HEX.black, isKnown: true },
      { name: 'blue-grey', label: 'Blue-grey', hex: PLUMAGE_COLOR_HEX['blue-grey'], isKnown: true },
    ])

    expect(getPlumageSwatches('crimson, white')).toEqual([
      { name: 'crimson', label: 'Crimson', hex: PLUMAGE_COLOR_HEX.crimson, isKnown: true },
      { name: 'white', label: 'White', hex: PLUMAGE_COLOR_HEX.white, isKnown: true },
    ])
  })

  it('falls back to a neutral swatch for unmapped future colors', () => {
    expect(getPlumageSwatches(['iridescent'])).toEqual([
      { name: 'iridescent', label: 'Iridescent', hex: PLUMAGE_FALLBACK_HEX, isKnown: false },
    ])
  })

  it('returns an empty array for null/empty input', () => {
    expect(getPlumageSwatches(null)).toEqual([])
    expect(getPlumageSwatches([])).toEqual([])
  })
})
