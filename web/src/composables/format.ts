export function formatSerial(n: number): string {
  return String(n).padStart(4, '0')
}

const BIRD_SIZE_CATEGORIES = ['Tiny', 'Small', 'Medium', 'Large', 'Very large']

export function formatBirdSize(size?: string | null, lengthCm?: number | null, sizeRange?: string | null) {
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

export function formatBirdWeight(weightG?: { min: number, max: number } | null): string | null {
  if (!weightG || !Number.isFinite(weightG.min) || !Number.isFinite(weightG.max) || weightG.max <= 0)
    return null
  const useKg = weightG.max >= 1000
  const fmt = (grams: number) => useKg ? (grams / 1000).toFixed(2) : `${grams}`
  const unit = useKg ? 'kg' : 'g'
  return weightG.min === weightG.max
    ? `${fmt(weightG.min)}\u00A0${unit}`
    : `${fmt(weightG.min)}–${fmt(weightG.max)}\u00A0${unit}`
}

export function formatBirdWingspan(wingspanCm?: { min: number, max: number } | null): string | null {
  if (!wingspanCm || !Number.isFinite(wingspanCm.min) || !Number.isFinite(wingspanCm.max) || wingspanCm.max <= 0)
    return null
  return wingspanCm.min === wingspanCm.max
    ? `${wingspanCm.min}\u00A0cm`
    : `${wingspanCm.min}–${wingspanCm.max}\u00A0cm`
}
