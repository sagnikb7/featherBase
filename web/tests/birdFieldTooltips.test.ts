import { describe, expect, it } from 'vitest'
import {
  MOVEMENT_TOOLTIPS,
  RANGE_SIZE_TOOLTIPS,
  SEASONALITY_TOOLTIPS,
  getMovementTooltip,
  getRangeSizeTooltip,
  getSeasonalityTooltip,
} from '../src/utils/birdFieldTooltips'

describe('birdFieldTooltips', () => {
  it('covers every pipeline enum value for range size, movement, and presence in India', () => {
    expect(Object.keys(RANGE_SIZE_TOOLTIPS).sort()).toEqual([
      'large',
      'moderate',
      'restricted',
      'very large',
    ])
    expect(Object.keys(MOVEMENT_TOOLTIPS).sort()).toEqual([
      'altitudinal migrant',
      'local migrant',
      'partial migrant',
      'passage migrant',
      'pelagic',
      'resident',
      'summer visitor',
      'vagrant',
      'winter visitor',
    ])
    expect(Object.keys(SEASONALITY_TOOLTIPS).sort()).toEqual([
      'extirpated',
      'monsoon visitor',
      'passage migrant',
      'pelagic visitor',
      'resident',
      'summer visitor',
      'vagrant',
      'winter visitor',
      'year-round',
    ])
  })

  it('normalizes casing/whitespace and returns null for unknown or empty values', () => {
    expect(getRangeSizeTooltip(' Very Large ')).toMatch(/geographic range/i)
    expect(getRangeSizeTooltip('very large')).toMatch(/not population count/i)
    expect(getMovementTooltip('Local Migrant')).toMatch(/short-distance/i)
    expect(getSeasonalityTooltip('Year-Round')).toMatch(/all seasons/i)
    expect(getMovementTooltip('')).toBeNull()
    expect(getSeasonalityTooltip('unknown')).toBeNull()
  })
})
