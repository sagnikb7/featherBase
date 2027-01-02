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

function setup(cached?: Response) {
  const worker = source.replace('__FEATHERBASE_RELEASE__', JSON.stringify(release))
  const cache = {
    match: vi.fn(async () => cached?.clone()),
    put: vi.fn<(request: Request | string, response: Response) => Promise<void>>().mockResolvedValue(undefined),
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
    Request: class { constructor(public source: Request) {} },
    Response,
    URL,
  })

  async function request(url: string, mode = 'cors') {
    const respondWith = vi.fn<(response: Promise<Response>) => void>()
    const waitUntil = vi.fn<(work: Promise<unknown>) => void>()
    handlers.get('fetch')!({ request: { url, mode, method: 'GET' } as Request, respondWith, waitUntil })
    const response = await respondWith.mock.calls[0][0]
    await waitUntil.mock.calls[0]?.[0]
    return response
  }

  return { cache, fetch, request }
}

function saved(body: unknown, age = 0) {
  return Response.json(body, { headers: { 'X-Cached-At': String(cachedAt - age) } })
}

it('opens bird data from the saved copy without a network request', async () => {
  const { fetch, request } = setup(saved([1]))
  expect(await (await request(catalogUrl)).json()).toEqual([1])
  expect(fetch).not.toHaveBeenCalled()
})

it('opens an old copy right away and refreshes it in the background', async () => {
  const { cache, request } = setup(saved([1], 300_000))
  expect(await (await request(catalogUrl)).json()).toEqual([1])

  const replacement = cache.put.mock.calls[0][1]
  expect(replacement.headers.get('X-Cached-At')).toBe(String(cachedAt))
  expect(await replacement.json()).toEqual({ source: 'network' })
})

it('keeps the saved copy when a refresh fails', async () => {
  const offline = setup(saved([1], 300_000))
  offline.fetch.mockRejectedValueOnce(new Error('offline'))
  expect(await (await offline.request(catalogUrl)).json()).toEqual([1])

  const broken = setup(saved([1], 300_000))
  broken.fetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
  await broken.request(catalogUrl)
  expect(broken.cache.put).not.toHaveBeenCalled()
})

it('opens app pages from the release copy and everything else from the network', async () => {
  const { fetch, request } = setup(new Response('app'))
  for (const path of ['/', '/settings', '/bird/24', '/?family=Strigidae'])
    expect(await (await request(origin + path, 'navigate')).text()).toBe('app')
  expect(fetch).not.toHaveBeenCalled()

  expect(await (await request(`${origin}/pipeline`, 'navigate')).json()).toEqual({ source: 'network' })
  const firstVisit = setup()
  expect(await (await firstVisit.request(origin, 'navigate')).json()).toEqual({ source: 'network' })
})

it('leaves other origins alone', async () => {
  await expect(setup().request('https://other.example/data/catalog.json')).rejects.toThrow()
})
