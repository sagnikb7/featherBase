import { beforeEach, vi } from 'vitest'

interface CatalogRecord {
  serialNumber: number
  name: string
  [field: string]: unknown
}

let records: CatalogRecord[] = []

/** Answers requests for the published data files. The app keeps the big ones for the whole page load. */
export const assetsFetch = vi.fn(async (url: string) => {
  const [, serial] = url.match(/\/birds\/(\d+)\.json$/) ?? []
  if (!serial)
    return Response.json(records)
  const bird = records.find(record => record.serialNumber === Number(serial))
  return bird ? Response.json(bird) : new Response(null, { status: 404 })
})

export function serveCatalog(birds: CatalogRecord[]) {
  records = birds
  vi.stubGlobal('fetch', assetsFetch)
}

beforeEach(() => {
  assetsFetch.mockClear()
})
