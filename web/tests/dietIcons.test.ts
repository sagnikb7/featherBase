import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DIET_FALLBACK_ICON,
  DIET_ICON_GROUPS,
  DIET_ICON_SNAPSHOT_COUNT,
  DIET_ICON_UNIQUE_COUNT,
  resolveDietItem,
} from '../src/utils/dietIcons'

describe('dietIcons', () => {
  it('tracks the 650-species snapshot with 387 unique terms and zero duplicates across groups', () => {
    expect(DIET_ICON_SNAPSHOT_COUNT).toBe(650)
    expect(DIET_ICON_UNIQUE_COUNT).toBe(387)
    const seen = new Set<string>()
    for (const group of DIET_ICON_GROUPS) {
      for (const term of group.terms) {
        expect(seen.has(term)).toBe(false)
        seen.add(term)
      }
    }
    expect(seen.size).toBe(387)
  })

  it('maps related foods to shared icons and keeps the original label', () => {
    expect(resolveDietItem('Bone marrow').icon).toBe('i-ph-bone')
    expect(resolveDietItem('bones').icon).toBe('i-ph-bone')
    expect(resolveDietItem('fish').icon).toBe('i-ph-fish')
    expect(resolveDietItem('Small fish')).toMatchObject({
      label: 'Small fish',
      normalized: 'small fish',
      icon: 'i-ph-fish',
      isKnown: true,
    })
    expect(resolveDietItem('pigeon peas').groupId).toBe('nuts_legumes')
  })

  it('falls back cleanly for newly introduced future foods', () => {
    expect(resolveDietItem('mystery berry-nut')).toEqual({
      label: 'mystery berry-nut',
      normalized: 'mystery berry-nut',
      groupId: 'other',
      groupLabel: 'Other',
      icon: DIET_FALLBACK_ICON,
      isKnown: false,
    })
  })

  it('keeps every diet icon safelisted in uno.config.ts so CSS bundling never drops dynamic icons', () => {
    const unoConfig = readFileSync(resolve(__dirname, '../uno.config.ts'), 'utf8')
    const icons = new Set([DIET_FALLBACK_ICON, ...DIET_ICON_GROUPS.map(g => g.icon)])
    for (const icon of icons) {
      expect(unoConfig, `Missing '${icon}' in web/uno.config.ts safelist`).toContain(`'${icon}'`)
    }
  })
})
