import { describe, expect, it } from 'vitest'
import { formatBirdSize } from '../src/composables/format'
import { getIucnStatusLabel } from '../src/composables/iucn'

describe('formatBirdSize', () => {
  it.each(['Tiny', 'Small', 'Medium', 'Large', 'Very large'].map((label, index) => [label, index + 1] as const))('uses the catalog category %s for its scale position', (label, rank) => {
    expect(formatBirdSize(label.toUpperCase(), 45)).toEqual({ label, rank, steps: 5, length: '45\u00A0cm' })
  })

  it('uses the recorded length when both length and range are available', () => {
    expect(formatBirdSize('medium', 34, '30-40 cm').length).toBe('34\u00A0cm')
  })

  it('preserves the legacy range and qualifiers embedded in the category field', () => {
    expect(formatBirdSize(' small,16-20 cm (plus 10 cm streamers) ')).toEqual({
      label: 'Small',
      rank: 2,
      steps: 5,
      length: '16–20\u00A0cm (plus 10\u00A0cm streamers)',
    })
  })

  it('falls back to the recorded range when length is absent or unusable', () => {
    expect(formatBirdSize('medium', 0, '30 - 40 cm').length).toBe('30–40\u00A0cm')
  })

  it('avoids assigning a scale position to unrecognized or missing categories', () => {
    expect(formatBirdSize('unknown', 30)).toMatchObject({ label: 'unknown', rank: 0, length: '30\u00A0cm' })
    expect(formatBirdSize(null)).toMatchObject({ label: '', rank: 0, length: '' })
  })
})

describe('getIucnStatusLabel', () => {
  it('maps standard, Data Deficient, and Not Evaluated IUCN codes to labels', () => {
    expect(getIucnStatusLabel('LC')).toBe('Least Concern')
    expect(getIucnStatusLabel('DD')).toBe('Data Deficient')
    expect(getIucnStatusLabel('NE')).toBe('Not Evaluated')
    expect(getIucnStatusLabel(null)).toBe('')
  })
})
