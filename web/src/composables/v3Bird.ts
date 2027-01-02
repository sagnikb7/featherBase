import { baseUrl } from './apiBase'
import { birdLocationLinks } from './birdDetail'
import { groupColor } from './groupColor'
import type { Bird, BirdListEntry, BirdOrnithologyVerification } from '~/types/common'

export const V3_PIPELINE_SIGNATURE = 'fb-pipeline-v3.0'

interface ArchivalNotice {
  eyebrow: string
  title: string
  description: string
}

export interface SimilarSpeciesItem {
  label: string
  query: string
  href: string
}

interface LocationDisplayItem {
  name: string
  href: string | null
}

interface V3MovementFacts {
  rangeSize: string
  primaryLabel: string
  primaryValue: string
  secondaryLabel: string | null
  secondaryValue: string | null
  isExtirpated: boolean
}

interface V3ExternalLink {
  label: string
  url: string
  ariaLabel: string
  code: string | null
}

interface V3ReferenceInfo {
  ebirdSlug: string | null
  ebirdUrl: string | null
  ebirdAriaLabel: string
  wikipediaUrl: string | null
  wikipediaAriaLabel: string
  links: V3ExternalLink[]
  provenanceText: string | null
  verifiedDate: string | null
}

interface HomeRouteFilters {
  view: string
  group: string
  order: string
  family: string
  palette: string
  dietGuild: string
  movement: string
  iucn: string
  bodySize: string
  hotspot: string
  rarity: string
  habitatRealm: string
  q: string
}

interface V3TaxonomyRow {
  label: string
  value: string
  commonName?: string | null
  description?: string | null
  count?: number | null
  to: { path: string, query: Record<string, string> }
  linkClass: string
  style?: Record<string, string>
}

interface V3MonographModel {
  callText: string
  juvenileText: string
  similarItems: SimilarSpeciesItem[]
  showSimilarHeading: boolean
  hasFieldNotes: boolean
  fieldNotesTitle: string
  fieldNotesAriaLabel: string
  panelClass: string
  taxonomyRows: V3TaxonomyRow[]
  hasColophon: boolean
  reference: V3ReferenceInfo
}

const NON_GEOGRAPHIC_NOTE_RE = /^(?:historical records|no recent records|no confirmed records|extirpated|extinct|unknown)\b/i

export function isV3PipelineBird(bird?: Bird | null): boolean {
  if (!bird)
    return false
  if (bird.pipelineVersion === V3_PIPELINE_SIGNATURE)
    return true
  return bird.verification?.ornithology?.pipelineVersion === V3_PIPELINE_SIGNATURE
}

function buildArchivalDescription(iucnStatus: string, isExtirpated: boolean): string {
  if (iucnStatus === 'EX')
    return 'Extinct taxon known from museum specimens and historical accounts; no field photographs exist.'
  if (iucnStatus === 'EW')
    return 'Extinct in the wild; no verified wild field photographs are archived for this species.'
  if (isExtirpated && iucnStatus === 'CR')
    return 'Critically Endangered and considered extirpated in India; documented only from historical specimens and accounts.'
  if (iucnStatus === 'CR')
    return 'Critically Endangered taxon with no verified field photographs in the Macaulay Library archive.'
  return 'No confirmed field photographs are currently available in the reference archive for this species.'
}

function isHistoricConservationStatus(status: string): boolean {
  return status === 'EX' || status === 'EW' || status === 'CR'
}

export function resolveArchivalNotice(bird?: Bird | null, imageCount = 0): ArchivalNotice | null {
  if (!bird || imageCount > 0)
    return null

  const imageStatus = bird.meta?.imageStatus
  const isExtirpated = (bird.seasonalityInIndia ?? '').trim().toLowerCase() === 'extirpated'
  const isHistoric = isHistoricConservationStatus(bird.iucnStatus) || isExtirpated
  const inferredArchival = isV3PipelineBird(bird) && imageStatus !== 'pending' && isHistoric

  if (imageStatus !== 'no_images_available' && !inferredArchival)
    return null

  const historicalEyebrow = isExtirpated || bird.iucnStatus === 'EX'
  return {
    eyebrow: historicalEyebrow ? 'Archival taxon · Historical record' : 'Archival taxon',
    title: 'No confirmed field photographs',
    description: buildArchivalDescription(bird.iucnStatus, isExtirpated),
  }
}

export function normalizeSimilarSpeciesQuery(raw: string): string {
  return raw
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function canonicalBirdName(name: string): string {
  return normalizeSimilarSpeciesQuery(name)
    .toLowerCase()
    .replace(/[-–—\s]+/g, ' ')
    .replace(/\bgrey\b/g, 'gray')
    .trim()
}

export function buildSimilarSpeciesItems(similarSpecies?: string[] | null): SimilarSpeciesItem[] {
  if (!Array.isArray(similarSpecies) || similarSpecies.length === 0)
    return []

  const seen = new Set<string>()
  const items: SimilarSpeciesItem[] = []
  for (const entry of similarSpecies) {
    const label = entry.trim()
    const query = normalizeSimilarSpeciesQuery(label)
    const key = label.toLowerCase()
    if (!label || !query || seen.has(key))
      continue
    seen.add(key)
    items.push({
      label,
      query,
      href: `/?q=${encodeURIComponent(query)}`,
    })
  }
  return items
}

export async function resolveSimilarSpeciesSerial(query: string, signal?: AbortSignal): Promise<number | null> {
  const trimmed = normalizeSimilarSpeciesQuery(query)
  if (trimmed.length < 3)
    return null

  const response = await fetch(`${baseUrl}/v1.0/birds?search=${encodeURIComponent(trimmed)}&size=8`, { signal })
  if (!response.ok)
    return null

  const payload: { success?: boolean, data?: BirdListEntry[] } = await response.json()
  if (!payload.success || !Array.isArray(payload.data))
    return null

  const target = canonicalBirdName(trimmed)
  const exact = payload.data.find(entry => canonicalBirdName(entry.name) === target)
  return exact?.serialNumber ?? null
}

export function resolveV3Locations(bestSeenAt?: Bird['bestSeenAt']): LocationDisplayItem[] {
  return birdLocationLinks(bestSeenAt).map(item => ({
    name: item.name,
    href: NON_GEOGRAPHIC_NOTE_RE.test(item.name) ? null : item.href,
  }))
}

export function resolveV3MovementFacts(
  bird?: Pick<Bird, 'distributionRangeSize' | 'migrationStatus' | 'seasonalityInIndia'> | null,
): V3MovementFacts {
  const rangeSize = (bird?.distributionRangeSize ?? '').trim()
  const migration = (bird?.migrationStatus ?? '').trim()
  const seasonality = (bird?.seasonalityInIndia ?? '').trim()
  const isExtirpated = seasonality.toLowerCase() === 'extirpated'

  if (!seasonality || migration.toLowerCase() === seasonality.toLowerCase()) {
    return {
      rangeSize,
      primaryLabel: seasonality ? 'Status in India' : 'Migration',
      primaryValue: seasonality || migration,
      secondaryLabel: null,
      secondaryValue: null,
      isExtirpated,
    }
  }

  return {
    rangeSize,
    primaryLabel: 'Movement',
    primaryValue: migration,
    secondaryLabel: 'Presence in India',
    secondaryValue: seasonality,
    isExtirpated,
  }
}

function formatProvenanceSource(ornithology?: BirdOrnithologyVerification): string {
  const raw = ornithology?.source?.trim()
  if (!raw)
    return 'eBird & literature'
  return raw.replace(/\s*\+\s*/g, ' & ')
}

const WIKIPEDIA_WIKI_PREFIX = 'https://en.wikipedia.org/wiki/'

function resolveEbirdSlug(bird?: Bird | null): string | null {
  if (!bird)
    return null
  const raw = bird.meta?.ebirdSlug || bird.ebirdSlug || bird.speciesCode || ''
  return raw.trim() || null
}

function resolveWikipediaUrl(bird?: Bird | null): string | null {
  if (!bird)
    return null
  const stored = bird.wikipediaUrl?.trim()
  if (stored && stored.startsWith(WIKIPEDIA_WIKI_PREFIX))
    return stored
  const sci = bird.scientificName?.trim()
  if (!sci)
    return null
  return `${WIKIPEDIA_WIKI_PREFIX}${encodeURIComponent(sci.replace(/\s+/g, '_'))}`
}

function hasVerifiedOrnithology(bird?: Bird | null): boolean {
  if (!bird)
    return false
  if (bird.verification?.ornithology?.verified)
    return true
  return isV3PipelineBird(bird)
}

export function resolveV3Reference(bird?: Bird | null): V3ReferenceInfo {
  const ebirdSlug = resolveEbirdSlug(bird)
  const ebirdUrl = ebirdSlug ? `https://ebird.org/species/${encodeURIComponent(ebirdSlug)}` : null
  const wikipediaUrl = resolveWikipediaUrl(bird)
  const birdName = bird?.name ?? 'species'
  const ebirdAriaLabel = `Open ${birdName} on eBird (opens in a new tab)`
  const wikipediaAriaLabel = `Open ${birdName} on Wikipedia (opens in a new tab)`
  const links: V3ExternalLink[] = []
  if (ebirdUrl)
    links.push({ label: 'eBird', url: ebirdUrl, ariaLabel: ebirdAriaLabel, code: ebirdSlug })
  if (wikipediaUrl)
    links.push({ label: 'Wikipedia', url: wikipediaUrl, ariaLabel: wikipediaAriaLabel, code: null })

  const ornithology = bird?.verification?.ornithology
  const provenanceText = hasVerifiedOrnithology(bird)
    ? `Verified · ${formatProvenanceSource(ornithology)} · Ornithology v3.0`
    : null

  return {
    ebirdSlug,
    ebirdUrl,
    ebirdAriaLabel,
    wikipediaUrl,
    wikipediaAriaLabel,
    links,
    provenanceText,
    verifiedDate: ornithology?.date?.trim() || null,
  }
}

function buildTaxonomyRows(bird: Bird): V3TaxonomyRow[] {
  const rows: V3TaxonomyRow[] = []
  const order = bird.order?.trim()
  if (order) {
    const orderMeta = bird.taxonomyMeta?.order
    rows.push({
      label: 'Order',
      value: order,
      commonName: orderMeta?.commonName || null,
      description: orderMeta?.description || null,
      count: bird.taxonomyCounts?.order ?? null,
      to: { path: '/', query: { order } },
      linkClass: 'v3-lineage-link',
    })
  }

  const family = bird.family?.trim()
  if (family) {
    const familyMeta = bird.taxonomyMeta?.family
    rows.push({
      label: 'Family',
      value: family,
      commonName: familyMeta?.commonName || null,
      description: familyMeta?.description || null,
      count: bird.taxonomyCounts?.family ?? null,
      to: { path: '/', query: { family } },
      linkClass: 'v3-lineage-link',
    })
  }

  const group = bird.commonGroup?.trim()
  if (group) {
    rows.push({
      label: 'Group',
      value: group,
      count: bird.taxonomyCounts?.group ?? null,
      to: { path: '/', query: { group } },
      linkClass: 'v3-lineage-link v3-lineage-link--group capitalize',
      style: { '--group-ink': groupColor(group).text },
    })
  }
  return rows
}

export function buildV3MonographModel(bird: Bird): V3MonographModel {
  const callText = bird.callDescription?.trim() || ''
  const juvenileText = bird.juvenileDescription?.trim() || ''
  const similarItems = buildSimilarSpeciesItems(bird.similarSpecies)
  const hasProseNotes = Boolean(callText || juvenileText)
  const hasFieldNotes = hasProseNotes || similarItems.length > 0
  const reference = resolveV3Reference(bird)

  return {
    callText,
    juvenileText,
    similarItems,
    showSimilarHeading: hasProseNotes && similarItems.length > 0,
    hasFieldNotes,
    fieldNotesTitle: hasProseNotes ? 'Field Notes' : 'Similar in India',
    fieldNotesAriaLabel: hasProseNotes ? 'Field notes and similar species' : 'Similar species in India',
    panelClass: hasFieldNotes ? 'bird-detail-panel bird-v3-panel bird-field-notes' : '',
    taxonomyRows: buildTaxonomyRows(bird),
    hasColophon: Boolean(reference.links.length > 0 || reference.provenanceText),
    reference,
  }
}

export function isPlainPrimaryClick(event: Pick<MouseEvent, 'defaultPrevented' | 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>): boolean {
  if (event.defaultPrevented || event.button !== 0)
    return false
  return !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
}

export async function navigateToSimilarSpecies(
  item: SimilarSpeciesItem,
  currentSerial: number,
  pushRoute: (target: string | { path: string, query: Record<string, string> }) => unknown,
  signal?: AbortSignal,
): Promise<void> {
  try {
    const serial = await resolveSimilarSpeciesSerial(item.query, signal)
    if (signal?.aborted)
      return
    if (serial && serial !== currentSerial)
      await pushRoute(`/bird/${serial}`)
    else
      await pushRoute({ path: '/', query: { q: item.query } })
  }
  catch {
    if (!signal?.aborted)
      await pushRoute({ path: '/', query: { q: item.query } })
  }
}

function singleQueryParam(value: unknown): string {
  if (typeof value === 'string')
    return value.trim()
  if (Array.isArray(value) && typeof value[0] === 'string')
    return value[0].trim()
  return ''
}

export const HOME_FILTER_KEYS = [
  'group',
  'order',
  'family',
  'palette',
  'dietGuild',
  'movement',
  'iucn',
  'bodySize',
  'hotspot',
  'rarity',
  'habitatRealm',
] as const

export function parseHomeRouteFilters(query: Record<string, unknown>): HomeRouteFilters {
  return {
    view: singleQueryParam(query.view).toLowerCase(),
    group: singleQueryParam(query.group),
    order: singleQueryParam(query.order),
    family: singleQueryParam(query.family),
    palette: singleQueryParam(query.palette).toLowerCase(),
    dietGuild: singleQueryParam(query.dietGuild).toLowerCase(),
    movement: singleQueryParam(query.movement).toLowerCase(),
    iucn: singleQueryParam(query.iucn).toLowerCase(),
    bodySize: singleQueryParam(query.bodySize).toLowerCase(),
    hotspot: singleQueryParam(query.hotspot).toLowerCase(),
    rarity: singleQueryParam(query.rarity),
    habitatRealm: singleQueryParam(query.habitatRealm).toLowerCase(),
    q: singleQueryParam(query.q) || singleQueryParam(query.search),
  }
}

export function hasActiveHomeFilter(filters: Omit<HomeRouteFilters, 'view' | 'q'>): boolean {
  return HOME_FILTER_KEYS.some(key => Boolean(filters[key]))
}

export function formatFieldIndexHeading(filters: Partial<Omit<HomeRouteFilters, 'view' | 'q'>>): string {
  if (filters.group)
    return filters.group
  if (filters.family)
    return `Family · ${filters.family}`
  if (filters.order)
    return `Order · ${filters.order}`
  if (filters.palette)
    return `Plumage · ${filters.palette}`
  if (filters.dietGuild)
    return `Diet · ${filters.dietGuild}`
  if (filters.movement)
    return `Movement · ${filters.movement}`
  if (filters.iucn)
    return `IUCN · ${filters.iucn.toUpperCase()}`
  if (filters.bodySize)
    return `Size · ${filters.bodySize.replace('-', ' ')}`
  if (filters.hotspot)
    return `Hotspot · ${filters.hotspot.replace('-', ' ')}`
  if (filters.rarity)
    return `Rarity · Tier ${filters.rarity}`
  if (filters.habitatRealm)
    return `Habitat · ${filters.habitatRealm.replace('-', ' ')}`
  return 'Field Index'
}
