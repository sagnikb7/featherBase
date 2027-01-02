export type IUCNStatus = 'LC' | 'NT' | 'VU' | 'EN' | 'CR' | 'EW' | 'EX' | 'DD' | 'NE'

interface BirdNeighbors {
  previous: number | null
  next: number | null
}

export interface BirdTaxonomyCounts {
  order: number | null
  family: number | null
  group: number | null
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
