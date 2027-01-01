/**
 * Plain-English tooltips explaining pipeline enum values for
 * Range size, Movement (migrationStatus), and Presence in India (seasonalityInIndia).
 *
 * Values match src/scripts/birdBatchSchema.js and run_species_batch.py.
 * Note: Range size describes geographic distribution area, NOT population count.
 */
export const RANGE_SIZE_TOOLTIPS: Record<string, string> = {
  'very large': 'Widespread geographic range across multiple continents or most of Eurasia/Africa (measures distribution area, not population count).',
  'large': 'Broad geographic range spanning a major region such as South & Southeast Asia or much of India (measures distribution area, not population count).',
  'moderate': 'Regional geographic range limited to specific zones like the Himalayas, Western Ghats, or Northeast India.',
  'restricted': 'Small, localized geographic range such as an island group, single mountain range, or narrow endemic pocket.',
}

export const MOVEMENT_TOOLTIPS: Record<string, string> = {
  'resident': 'Stays in roughly the same breeding and non-breeding range all year.',
  'local migrant': 'Makes short-distance movements within India driven by water, food, or monsoon conditions.',
  'altitudinal migrant': 'Moves seasonally up and down mountain slopes (typically breeding higher, wintering lower).',
  'partial migrant': 'Part of the population migrates seasonally while other individuals remain year-round.',
  'winter visitor': 'Breeds outside India (usually farther north) and spends the winter months here.',
  'summer visitor': 'Arrives in India during summer/monsoon to breed, then departs afterward.',
  'passage migrant': 'Stops briefly in India while migrating between breeding and wintering grounds elsewhere.',
  'pelagic': 'Spends most of its life over open ocean, rarely coming to shore except to breed or during storms.',
  'vagrant': 'Rare or accidental stray appearing far outside its normal expected range.',
}

export const SEASONALITY_TOOLTIPS: Record<string, string> = {
  'resident': 'Present and breeding across its Indian range throughout the year.',
  'year-round': 'Recorded in India in all seasons, though individuals may shift locally or include winter arrivals.',
  'winter visitor': 'Seen in India mainly during the winter non-breeding season (roughly Oct–Mar).',
  'summer visitor': 'Seen in India mainly during warmer months (roughly Mar–Aug), often to breed.',
  'monsoon visitor': 'Arrives in India primarily during the southwest monsoon season.',
  'passage migrant': 'Seen briefly in India only during spring and/or autumn migration transit.',
  'pelagic visitor': 'Irregularly observed offshore in Indian waters or along coasts after storms.',
  'vagrant': 'Recorded in India only as a rare, irregular stray outside normal range.',
  'extirpated': 'No longer survives in India; known only from historical records.',
}

function lookupTooltip(map: Record<string, string>, value?: string | null): string | null {
  const key = String(value ?? '').trim().toLowerCase()
  if (!key)
    return null
  return map[key] ?? null
}

export function getRangeSizeTooltip(value?: string | null): string | null {
  return lookupTooltip(RANGE_SIZE_TOOLTIPS, value)
}

export function getMovementTooltip(value?: string | null): string | null {
  return lookupTooltip(MOVEMENT_TOOLTIPS, value)
}

export function getSeasonalityTooltip(value?: string | null): string | null {
  return lookupTooltip(SEASONALITY_TOOLTIPS, value)
}
