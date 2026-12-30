export function formatSerial(n: number): string {
  return String(n).padStart(4, '0')
}

const BIRD_SIZE_CATEGORIES = ['Tiny', 'Small', 'Medium', 'Large', 'Very large']

export function formatBirdSize(size?: string | null, lengthCm?: number, sizeRange?: string | null) {
  const [category, ...inlineRange] = (size ?? '').split(',')
  const rank = BIRD_SIZE_CATEGORIES.findIndex(label => label.toLowerCase() === category.trim().toLowerCase()) + 1
  const recordedRange = sizeRange?.trim() || (rank ? inlineRange.join(',').trim() : '')
  const length = typeof lengthCm === 'number' && Number.isFinite(lengthCm) && lengthCm > 0
    ? `${lengthCm} cm`
    : recordedRange.replace(/(\d)\s*-\s*(?=\d)/g, '$1–')

  return {
    label: rank ? BIRD_SIZE_CATEGORIES[rank - 1] : (size ?? '').trim(),
    length: length.replace(/(\d) +cm\b/gi, '$1\u00A0cm'),
    rank,
    steps: BIRD_SIZE_CATEGORIES.length,
  }
}
