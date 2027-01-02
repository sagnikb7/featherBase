import { beforeEach, vi } from 'vitest'

interface CatalogRecord {
  serialNumber: number
  name: string
  [field: string]: unknown
}

let records: CatalogRecord[] = []

/** Answers requests for both published data files. The app keeps them for the whole page load. */
export const assetsFetch = vi.fn(async (_url: string) => Response.json(records))

export function serveCatalog(birds: CatalogRecord[]) {
  records = birds
  vi.stubGlobal('fetch', assetsFetch)
}

beforeEach(() => {
  assetsFetch.mockClear()
})
