import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assetsFetch, serveCatalog } from './serveCatalog'

const birds = [
  { serialNumber: 1, name: 'Brown Fish Owl', scientificName: 'Ketupa zeylonensis', order: 'Strigiformes', family: 'Strigidae', commonGroup: 'Owls', colors: ['brown'], rarity: 2, image: 'owl.jpg' },
  { serialNumber: 2, name: 'Grey Francolin', scientificName: 'Ortygornis pondicerianus', order: 'Galliformes', family: 'Phasianidae', commonGroup: 'Pheasants', colors: ['grey'], rarity: 1 },
  { serialNumber: 5, name: 'Owlet Moth-eater', scientificName: 'Testus testus', order: 'Strigiformes', family: 'Strigidae', commonGroup: 'Owls', colors: ['brown'], rarity: 1 },
]
const PUBLISHED = 'https://sagnikb7.github.io/featherbase-images/data/catalog.json'

let catalog: typeof import('../src/composables/catalog')
async function names(query: Parameters<typeof catalog.queryBirds>[0]) {
  return (await catalog.queryBirds(query)).data.map(bird => bird.name)
}

beforeEach(async () => {
  vi.resetModules()
  catalog = await import('../src/composables/catalog')
  serveCatalog(birds)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('searching in the browser', () => {
  it('downloads the catalog once and ranks results like the API', async () => {
    expect(await names({ search: 'owl' })).toEqual(['Owlet Moth-eater', 'Brown Fish Owl'])
    expect(await names({ search: 'gray francolin' })).toEqual(['Grey Francolin'])
    expect(await names({ search: '5' })).toEqual(['Owlet Moth-eater'])
    expect(await names({ search: 'penguin' })).toEqual([])
    expect(assetsFetch.mock.calls).toEqual([[PUBLISHED]])
  })

  it('filters, pages, and describes the active filter', async () => {
    const result = await catalog.queryBirds({ family: 'strigidae', group: '', page: 2, size: 1 })
    expect(result.data.map(bird => bird.serialNumber)).toEqual([5])
    expect(result.pagination).toMatchObject({ page: 2, total: 2, hasNext: false })
    expect(result.lens?.key).toBe('family')
    expect((await catalog.queryBirds({ iucn: ' THREATENED ' })).data).toEqual([])
  })

  it('rejects filter values that do not exist', async () => {
    await expect(catalog.queryBirds({ palette: 'not-a-palette' })).rejects.toThrow('Failed to fetch birds data')
  })

  it('tries again after a failed download', async () => {
    assetsFetch.mockResolvedValueOnce(new Response(null, { status: 503 }))
    await expect(catalog.queryBirds({ search: 'owl' })).rejects.toThrow()
    expect(await names({ search: 'owl' })).toHaveLength(2)
  })
})

describe('loading one bird', () => {
  const requested = () => assetsFetch.mock.calls.map(([url]) => url.split('/data/')[1])
  const saveAllBirds = (saved: boolean) =>
    vi.stubGlobal('caches', { match: async () => saved ? new Response() : undefined })

  it('downloads only that bird until all birds are saved on the device', async () => {
    saveAllBirds(false)
    expect((await catalog.loadBird(2))?.name).toBe('Grey Francolin')
    expect(requested()).toEqual(['birds/2.json'])

    saveAllBirds(true)
    expect((await catalog.loadBird(5))?.name).toBe('Owlet Moth-eater')
    expect(requested()).toEqual(['birds/2.json', 'birds.json'])
  })

  it('uses the file with all birds when the single one is missing', async () => {
    assetsFetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
    expect((await catalog.loadBird(2))?.name).toBe('Grey Francolin')
    expect(requested()).toContain('birds.json')
  })

  it('does not download all birds for a serial that does not exist', async () => {
    expect(await catalog.loadBird(99)).toBeUndefined()
    expect(requested()).not.toContain('birds.json')
  })
})

it('resolves data, photo, and thumbnail URLs from imageSources.json via VITE_IMAGE_SOURCE', async () => {
  const { resolveAssetUrls } = await import('../src/utils/assetUrls')
  expect(resolveAssetUrls({ VITE_IMAGE_SOURCE: 'github', VITE_ASSETS_BASE_URL: 'https://cdn.example/' }))
    .toEqual({
      source: 'github',
      data: 'https://cdn.example/data/',
      photos: 'https://cdn.example/assets/images/optimised_birds/',
      thumbs: 'https://cdn.example/assets/images/thumbs/',
    })
  expect(resolveAssetUrls({ VITE_IMAGE_SOURCE: 'local', VITE_ASSETS_BASE_URL: 'https://cdn.example' }))
    .toEqual({
      source: 'local',
      data: '/data/',
      photos: '/images/birds/',
      thumbs: '/images/thumbs/',
    })
  expect(resolveAssetUrls({ VITE_IMAGE_SOURCE: 'avicommons' }))
    .toEqual({
      source: 'avicommons',
      data: 'https://sagnikb7.github.io/featherbase-images/data/',
      photos: 'https://static.avicommons.org/',
      thumbs: 'https://static.avicommons.org/',
    })
})
