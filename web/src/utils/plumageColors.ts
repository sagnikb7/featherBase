/**
 * Natural ornithological swatch hexes for bird plumage colors.
 *
 * Computed from the first 650 ingested Indian bird species
 * (data/local-dump/latest/birds.json — 29 unique normalized colors).
 * Recompute once the full ~1,394-species catalog is ingested, since
 * new color labels may appear in batches #651–1394.
 */
export const PLUMAGE_SWATCH_SNAPSHOT_COUNT = 650

export const PLUMAGE_COLOR_HEX: Record<string, string> = {
  'black': '#1f2328',
  'white': '#f8f9fa',
  'brown': '#7a5230',
  'grey': '#8a929a',
  'yellow': '#e6c229',
  'buff': '#d9b98c',
  'rufous': '#b55239',
  'green': '#3f7d4c',
  'red': '#c0392b',
  'orange': '#d97724',
  'chestnut': '#8c3b2b',
  'blue': '#2f6ea5',
  'pink': '#d98ca3',
  'olive': '#6b7540',
  'crimson': '#9e1b32',
  'slate': '#52606d',
  'cinnamon': '#b86f42',
  'purple': '#6b4c8c',
  'maroon': '#641e2e',
  'bronze': '#8c6d3b',
  'blue-grey': '#6e8394',
  'violet': '#7a4ca6',
  'copper': '#b86b3a',
  'cream': '#f3e9d2',
  'tawny': '#c48a47',
  'rufous-chestnut': '#9d432e',
  'olive-brown': '#6e603d',
  'light brown': '#a67c52',
  'lilac': '#b399c7',
}

export const PLUMAGE_FALLBACK_HEX = '#9aa1a8'

export interface PlumageSwatch {
  name: string
  label: string
  hex: string
  isKnown: boolean
}

export function formatPlumageLabel(raw: string): string {
  const cleaned = raw.trim().toLowerCase()
  if (!cleaned)
    return ''
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

export function getPlumageSwatches(colors: string[] | string | null | undefined): PlumageSwatch[] {
  const list = Array.isArray(colors)
    ? colors
    : typeof colors === 'string'
      ? colors.split(',')
      : []

  const seen = new Set<string>()
  const result: PlumageSwatch[] = []

  for (const item of list) {
    const key = String(item ?? '').trim().toLowerCase()
    if (!key || seen.has(key))
      continue
    seen.add(key)
    const hex = PLUMAGE_COLOR_HEX[key]
    result.push({
      name: key,
      label: formatPlumageLabel(key),
      hex: hex ?? PLUMAGE_FALLBACK_HEX,
      isKnown: Boolean(hex),
    })
  }

  return result
}
