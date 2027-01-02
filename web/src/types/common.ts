export type IUCNStatus = 'LC' | 'NT' | 'VU' | 'EN' | 'CR' | 'EW' | 'EX' | 'DD' | 'NE'

interface BirdNeighbors {
  previous: number | null
  next: number | null
}

// fallow-ignore-next-line unused-type -- shared API contract shape nested on Bird
export interface BirdTaxonomyCounts {
  order: number | null
  family: number | null
  group: number | null
}

// fallow-ignore-next-line unused-type -- shared API contract shape nested on BirdTaxonomyMeta
export interface TaxonGlossaryEntry {
  name: string
  commonName: string
  description: string
  order?: string
  wikipediaUrl?: string | null
}

// fallow-ignore-next-line unused-type -- shared API contract shape nested on Bird
export interface BirdTaxonomyMeta {
  order: TaxonGlossaryEntry | null
  family: TaxonGlossaryEntry | null
}

interface BirdFieldVerification {
  verified?: boolean
  date?: string
  source?: string
}

export interface BirdOrnithologyVerification {
  pipelineVersion?: string
  verified?: boolean
  status?: string
  date?: string
  source?: string
  draftModel?: string
  verifierModel?: string
  correctionsCount?: number
  notes?: string
}

export interface BirdVerification {
  scientificName?: BirdFieldVerification
  order?: BirdFieldVerification
  family?: BirdFieldVerification
  commonGroup?: BirdFieldVerification
  ornithology?: BirdOrnithologyVerification
  [key: string]: unknown
}

export interface Bird {
  _id: string
  name: string
  scientificName: string
  serialNumber: number
  neighbors?: BirdNeighbors
  taxonomyCounts?: BirdTaxonomyCounts
  taxonomyMeta?: BirdTaxonomyMeta
  hash: string
  iucnStatus: string
  habitat: string[]
  distributionRangeSize: string
  bestSeenAt: string | string[]
  migrationStatus: string
  seasonalityInIndia?: string | null
  order: string
  family: string
  commonGroup: string
  rarity: number
  identification: string
  colors: string[] | string
  size: string
  sizeRange?: string
  lengthCm?: number | null
  weightG?: { min: number, max: number } | null
  wingspanCm?: { min: number, max: number } | null
  callDescription?: string | null
  juvenileDescription?: string | null
  similarSpecies?: string[] | null
  diet: string[]
  speciesCode?: string
  ebirdSlug?: string | null
  wikipediaUrl?: string | null
  version?: string
  pipelineVersion?: string
  verification?: BirdVerification
  created_at: string
  updated_at: string
  __v: number
  meta: Meta
}

export interface SingleBirdResponse {
  success: boolean
  data: Bird
  neighbors?: BirdNeighbors
  taxonomyCounts?: BirdTaxonomyCounts
  taxonomyMeta?: BirdTaxonomyMeta
}

interface Meta {
  ebirdSlug?: string
  imageStatus?: 'complete' | 'no_images_available' | 'pending'
  images: Image[]
}

export interface Image {
  file: string | null
  cdn: string | null
  tags: string[]
}

export interface BirdThumbnail {
  file: string | null
  cdn: string | null
}

export interface BirdListEntry {
  id: number
  serialNumber: number
  name: string
  scientificName: string
  commonGroup?: string
  thumbnail?: BirdThumbnail | null
}

export interface ActiveFilterLens {
  key: string
  value: string
  eyebrow: string
  title: string
  description: string | null
}

export interface DiscoverPaletteModule {
  slug: string
  title: string
  subtitle: string
  colors: string[]
  totalCount: number
  previewBirds: BirdListEntry[]
}

// fallow-ignore-next-line unused-type -- shared API contract shape nested on DiscoverInsightModule
export interface DiscoverInsightBar {
  id: string
  label: string
  count: number
  pct: number
  tone?: string
  query: Record<string, string>
}

// fallow-ignore-next-line unused-type -- shared API contract shape nested on DiscoverInsightModule
export interface DiscoverExtremeBird extends BirdListEntry {
  metric: string
}

// fallow-ignore-next-line unused-type -- shared API contract shape nested on DailyDiscoverPayload
export interface DiscoverInsightModule {
  themeId: string
  eyebrow: string
  title: string
  headline: string
  footnote: string
  cta?: { label: string, query: Record<string, string> }
  extremes?: { smallest: DiscoverExtremeBird, largest: DiscoverExtremeBird } | null
  bars: DiscoverInsightBar[]
}

// fallow-ignore-next-line unused-type -- shared API contract shape nested on DailyDiscoverPayload
export interface DiscoverFamilyModule {
  family: string
  commonName: string
  order: string
  description: string
  totalCount: number
  previewBirds: BirdListEntry[]
}

// fallow-ignore-next-line unused-type -- shared API contract shape nested on DailyDiscoverPayload
export interface DiscoverSingularEntry {
  bird: BirdListEntry
  family: string
  commonName: string
  hook: string
}

export interface DailyDiscoverPayload {
  day: string
  totalSpecies: number
  palette: DiscoverPaletteModule
  insight: DiscoverInsightModule
  familySpotlight: DiscoverFamilyModule | null
  singularLineages: DiscoverSingularEntry[]
}
