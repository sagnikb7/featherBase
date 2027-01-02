import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../pwa/sw.js', import.meta.url), 'utf8')
const catalogUrl = 'https://cdn.example/data/catalog.json'
const release = { id: 'test', files: [], dataFiles: [catalogUrl], entry: 'assets/app.js' }
const origin = 'https://featherbase.example'
const cachedAt = 1_000_000

interface WorkerFetchEvent {
  request: Request
  respondWith: (response: Promise<Response>) => void
  waitUntil: (work: Promise<unknown>) => void
}

function setup(cached?: Response, apiOrigin?: string) {
  const worker = source.replace('__FEATHERBASE_RELEASE__', JSON.stringify({ ...release, apiOrigin }))
  const cache = {
    match: vi.fn(async () => cached),
    put: vi.fn<(request: Request, response: Response) => Promise<void>>().mockResolvedValue(undefined),
  }
  const fetch = vi.fn().mockResolvedValue(Response.json({ source: 'network' }))
  const handlers = new Map<string, (event: WorkerFetchEvent) => void>()
  runInNewContext(worker, {
    addEventListener: (name: string, handler: (event: WorkerFetchEvent) => void) => handlers.set(name, handler),
    caches: { open: async () => cache },
    clients: { matchAll: async () => [] },
    location: { origin },
    fetch,
    Date: { now: () => cachedAt },
    Headers,
    Response,
    URL,
  })

  async function request(path: string, base = apiOrigin ?? origin) {
    const respondWith = vi.fn<(response: Promise<Response>) => void>()
    const waitUntil = vi.fn<(work: Promise<unknown>) => void>()
    handlers.get('fetch')!({ request: new Request(base + path), respondWith, waitUntil })
    const response = await respondWith.mock.calls[0][0]
    await waitUntil.mock.calls[0]?.[0]
    return response
  }

  return { cache, fetch, request }
}

it('serves fresh catalog data without a network request', async () => {
  const cached = Response.json({ source: 'cache' }, { headers: { 'X-Cached-At': String(cachedAt) } })
  const { fetch, request } = setup(cached)

  expect(await (await request('/v1.0/birds/24')).json()).toEqual({ source: 'cache' })
  expect(fetch).not.toHaveBeenCalled()
})

it('serves stale catalog data while refreshing the cache in the background', async () => {
  const cached = Response.json({ source: 'cache' }, { headers: { 'X-Cached-At': String(cachedAt - 300_000) } })
  const { cache, request } = setup(cached)

  expect(await (await request('/v1.0/birds?page=2')).json()).toEqual({ source: 'cache' })

  const [storedRequest, replacement] = cache.put.mock.calls[0]
  expect(storedRequest.url).toBe(`${origin}/v1.0/birds?page=2`)
  expect(replacement.headers.get('X-Cached-At')).toBe(String(cachedAt))
  expect(await replacement.json()).toEqual({ source: 'network' })
})

it('tries the network for the daily bird and discover feed, then returns cached results when offline', async () => {
  const daily = setup(Response.json({ source: 'cache' }))
  daily.fetch.mockRejectedValueOnce(new Error('offline'))
  expect(await (await daily.request('/v1.0/birds/daily')).json()).toEqual({ source: 'cache' })
  expect(daily.fetch).toHaveBeenCalledOnce()

  const discover = setup(Response.json({ source: 'cache' }))
  discover.fetch.mockRejectedValueOnce(new Error('offline'))
  expect(await (await discover.request('/v1.0/birds/discover')).json()).toEqual({ source: 'cache' })
  expect(discover.fetch).toHaveBeenCalledOnce()
})

it('returns an explicit 503 when an offline search has no cached response', async () => {
  const { fetch, request } = setup()
  fetch.mockRejectedValueOnce(new Error('offline'))

  const response = await request('/v1.0/birds?search=owl')
  expect(response.status).toBe(503)
  expect(await response.json()).toEqual({ success: false, error: 'Offline' })
})

it('bypasses a cached photo-less species record to check the network, while keeping extinct species cached', async () => {
  const pendingCached = Response.json(
    { success: true, data: { serialNumber: 605, meta: { images: [] } } },
    { headers: { 'X-Cached-At': String(cachedAt) } },
  )
  const pending = setup(pendingCached)
  pending.fetch.mockResolvedValueOnce(Response.json({
    success: true,
    data: { serialNumber: 605, meta: { imageStatus: 'complete', images: [{ file: 'tern.jpg' }] } },
  }))

  const liveResult = await (await pending.request('/v1.0/birds/605')).json()
  expect(pending.fetch).toHaveBeenCalledOnce()
  expect(liveResult.data.meta.images).toHaveLength(1)

  const extinctCached = Response.json(
    { success: true, data: { serialNumber: 33, meta: { imageStatus: 'no_images_available', images: [] } } },
    { headers: { 'X-Cached-At': String(cachedAt) } },
  )
  const extinct = setup(extinctCached)
  await extinct.request('/v1.0/birds/33')
  expect(extinct.fetch).not.toHaveBeenCalled()
})

it('caches catalog data from a configured API origin and ignores other origins', async () => {
  const apiOrigin = 'https://api.example'
  const cached = Response.json({ source: 'cache' }, { headers: { 'X-Cached-At': String(cachedAt) } })
  const { fetch, request } = setup(cached, apiOrigin)

  expect(await (await request('/v1.0/birds/24')).json()).toEqual({ source: 'cache' })
  expect(fetch).not.toHaveBeenCalled()
  await expect(request('/v1.0/birds/24', 'https://other.example')).rejects.toThrow()
})

it('opens the published catalog from the saved copy and refreshes an old one in the background', async () => {
  const saved = (age: number) => Response.json([{ serialNumber: 1 }], { headers: { 'X-Cached-At': String(cachedAt - age) } })
  const fresh = setup(saved(0))
  expect(await (await fresh.request(catalogUrl, '')).json()).toEqual([{ serialNumber: 1 }])
  expect(fresh.fetch).not.toHaveBeenCalled()

  const old = setup(saved(300_000))
  old.fetch.mockResolvedValueOnce(Response.json([{ serialNumber: 1 }, { serialNumber: 2 }]))
  expect(await (await old.request(catalogUrl, '')).json()).toHaveLength(1)
  expect(await old.cache.put.mock.calls[0][1].json()).toHaveLength(2)
})
