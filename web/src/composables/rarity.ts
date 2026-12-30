export const RARITY_TINT_PERCENT = 15

const RARITY_META: Record<number, { label: string, color: string, darkColor: string }> = {
  1: { label: 'Common', color: '#426047', darkColor: '#a8c2a6' },
  2: { label: 'Uncommon', color: '#2a5e70', darkColor: '#97c8d9' },
  3: { label: 'Rare', color: '#644286', darkColor: '#c9adef' },
  4: { label: 'Very Rare', color: '#854522', darkColor: '#e8ad86' },
  5: { label: 'Legendary', color: '#775200', darkColor: '#f1ce73' },
}

export function getRarity(level: number) {
  return RARITY_META[level] || RARITY_META[1]
}
