export type IUCNStatus = 'LC' | 'NT' | 'VU' | 'EN' | 'CR' | 'EW' | 'EX' | 'DD' | 'NE'

interface BirdNeighbors {
  previous: number | null
  next: number | null
}

export interface Bird {
  _id: string
  name: string
  scientificName: string
  serialNumber: number
  neighbors?: BirdNeighbors
  hash: string
  iucnStatus: string
  habitat: string[]
  distributionRangeSize: string
  bestSeenAt: string | string[]
  migrationStatus: string
  seasonalityInIndia?: string
  order: string
  family: string
  commonGroup: string
  rarity: number
  identification: string
  colors: string
  size: string
  sizeRange?: string
  lengthCm?: number
  weightG?: { min: number, max: number }
  wingspanCm?: { min: number, max: number }
  callDescription?: string
  juvenileDescription?: string
  similarSpecies?: string[]
  diet: string[]
  speciesCode?: string
  ebirdSlug?: string
  version?: string
  pipelineVersion?: string
  verification?: Record<string, unknown>
  created_at: string
  updated_at: string
  __v: number
  meta: Meta
};

export interface SingleBirdResponse {
  success: boolean
  data: Bird
  neighbors?: BirdNeighbors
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

export interface BirdListEntry {
  id: number
  serialNumber: number
  name: string
  scientificName: string
  commonGroup?: string
}
