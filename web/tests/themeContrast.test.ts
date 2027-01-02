// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { afterAll, describe, expect, it } from 'vitest'
import { RARITY_TINT_PERCENT, getRarity } from '../src/composables/rarity'

const style = document.createElement('style')
style.textContent = readFileSync('public/boot.css', 'utf8') + readFileSync('src/styles/tokens.css', 'utf8')
document.head.append(style)

const bootScript = readFileSync('public/boot.js', 'utf8')

afterAll(() => {
  style.remove()
  document.documentElement.className = ''
})

function rgb(value: string, background = [0, 0, 0]) {
  if (/^#[\da-f]{6}$/i.test(value))
    return [1, 3, 5].map(start => Number.parseInt(value.slice(start, start + 2), 16))
  const match = /^rgba\((.+)\)$/.exec(value)
  if (!match)
    throw new Error(`Expected a hex or RGBA color token, received "${value}"`)
  const [red, green, blue, alpha] = match[1].split(',').map(Number)
  return [red, green, blue].map((channel, index) => channel * alpha + background[index] * (1 - alpha))
}

function luminance(rgb: number[]) {
  const [red, green, blue] = rgb.map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(foreground: number[], background: number[]) {
  const levels = [luminance(foreground), luminance(background)]
  return (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05)
}

describe.each([
  { theme: 'Light', classes: '', scheme: 'light' },
  { theme: 'Dark', classes: 'dark', scheme: 'dark' },
  { theme: 'Midnight', classes: 'dark midnight', scheme: 'dark' },
])('$theme contrast', ({ theme, classes, scheme }) => {
  function color(token: string, background?: number[]) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(`--color-${token}`).trim()
    return rgb(value, background)
  }

  it('matches the installed app color and color scheme to the page at startup', () => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)
    try {
      runInNewContext(bootScript, {
        document,
        localStorage: { getItem: () => JSON.stringify({ theme: theme.toLowerCase() }) },
        matchMedia: () => ({ matches: false }),
      })
      const rootStyle = getComputedStyle(document.documentElement)
      expect(rootStyle.backgroundColor).toBe(`rgb(${color('bg').join(', ')})`)
      expect(rootStyle.colorScheme).toBe(scheme)
      expect(meta.content).toBe(rootStyle.getPropertyValue('--color-bg').trim())
    }
    finally {
      meta.remove()
    }
  })

  it('keeps text readable across the theme surfaces', () => {
    document.documentElement.className = classes
    for (const surface of ['bg', 'bg-raised', 'bg-botd', 'bg-taxonomy', 'bg-input', 'bg-muted']) {
      for (const ink of ['text', 'text-muted', 'text-faint']) {
        expect(contrast(color(ink), color(surface)), `${ink} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps search, focus, selected controls, and banners readable', () => {
    document.documentElement.className = classes
    for (const field of ['bg', 'bg-raised', 'bg-input'])
      expect(contrast(color('input-border'), color(field)), `search boundary on ${field}`).toBeGreaterThanOrEqual(3)

    for (const area of ['bg', 'bg-raised', 'bg-input']) {
      const surface = color(area)
      expect(contrast(color('accent'), surface), `focus ring on ${area}`).toBeGreaterThanOrEqual(3)
      expect(contrast(color('accent'), color('accent-light', surface)), `selected control on ${area}`).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(color('danger-text'), color('bg-raised')), 'offline banner').toBeGreaterThanOrEqual(4.5)
    expect(contrast(color('danger-text'), color('danger-light', color('bg'))), 'error text').toBeGreaterThanOrEqual(4.5)
    expect(contrast(color('accent'), color('bg-muted')), 'v3 control accent boundary on muted hover').toBeGreaterThanOrEqual(3)
  })

  it('distinguishes the selected theme card from its neighbors', () => {
    document.documentElement.className = classes
    const accent = color('accent')
    const selectedFill = color('accent-light', color('bg'))
    expect(contrast(accent, selectedFill), 'selected theme label').toBeGreaterThanOrEqual(4.5)
    expect(contrast(accent, color('bg-raised')), 'selected outline beside unselected cards').toBeGreaterThanOrEqual(3)
  })

  it('keeps every rarity label readable on its tinted badge', () => {
    document.documentElement.className = classes
    const surface = color('bg')
    const tint = RARITY_TINT_PERCENT / 100
    for (const level of [1, 2, 3, 4, 5]) {
      const rarity = getRarity(level)
      const ink = rgb(classes ? rarity.darkColor : rarity.color)
      const fill = surface.map((channel, index) => channel * (1 - tint) + ink[index] * tint)
      expect(contrast(ink, fill), rarity.label).toBeGreaterThanOrEqual(4.5)
    }
  })
})
