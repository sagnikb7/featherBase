const release = JSON.parse('__FEATHERBASE_RELEASE__')
const SHELL_PREFIX = 'featherbase-shell-'
const SHELL_CACHE = SHELL_PREFIX + release.id
const API_CACHE = 'featherbase-api-v3'
const HD_VOICE_RUNTIME_CACHE = 'featherbase-hd-voice-runtime'
const ON_DEMAND_ASSET_RE = /^\/assets\/(?:kokoro|ort-wasm)/
const TTL = 5 * 60 * 1000
const API_ORIGIN = release.apiOrigin || globalThis.location.origin

const shellFiles = release.files.map(file => `/${file}`)
const dataFiles = release.dataFiles.map(file => new URL(file, globalThis.location.origin).href)

let offline = false

async function announceConnection(nextOffline) {
  if (offline === nextOffline)
    return
  offline = nextOffline
  const clients = await globalThis.clients.matchAll({ type: 'window' })
  for (const client of clients)
    client.postMessage({ type: offline ? 'NETWORK_OFFLINE' : 'NETWORK_ONLINE' })
}

// The first visit loads the data before this worker is in charge, so save it here for offline use.
// The app still works without it, so a failure must not block the release.
async function saveDataFiles() {
  const cache = await caches.open(API_CACHE)
  await Promise.allSettled(dataFiles.map(async (url) => {
    const response = await fetch(url)
    if (response.ok)
      await saveApiResponse(cache, url, response)
  }))
}

globalThis.addEventListener('install', (event) => {
  event.waitUntil(saveDataFiles())
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE)
    try {
      const html = await fetch('/', { cache: 'reload' })
      if (!html.ok || !(await html.clone().text()).includes(`/${release.entry}`))
        throw new Error('Release HTML and service worker do not match')

      await Promise.all(shellFiles.map(async (url) => {
        const response = await fetch(url, { cache: 'reload' })
        if (!response.ok || response.headers.get('Content-Type')?.includes('text/html'))
          throw new Error(`Missing release asset: ${url}`)
        await cache.put(url, response)
      }))
      await cache.put('/', html)
    }
    catch (error) {
      await caches.delete(SHELL_CACHE)
      throw error
    }
    await globalThis.skipWaiting()
  })())
})

globalThis.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    const legacyShells = keys.filter(key => /^featherbase-v\d+$/.test(key))
    const oldApiCaches = keys.filter(key => /^featherbase-api-v\d+$/.test(key) && key !== API_CACHE)
    const oldShells = keys
      .filter(key => key.startsWith(SHELL_PREFIX) && key !== SHELL_CACHE)
      .sort()
    // Keep the immediately preceding shell release for open tabs still on its lazy chunks.
    await Promise.all([
      ...legacyShells.map(key => caches.delete(key)),
      ...oldApiCaches.map(key => caches.delete(key)),
      ...oldShells.slice(0, -1).map(key => caches.delete(key)),
    ])
    await globalThis.clients.claim()
  })())
})

async function liveRequest(request) {
  try {
    const response = await fetch(request)
    await announceConnection(false)
    return response
  }
  catch (error) {
    await announceConnection(true)
    throw error
  }
}

function offlineApiResponse() {
  return Response.json({ success: false, error: 'Offline' }, { status: 503 })
}

async function apiResponse(request, cache, { bypassHttpCache = false } = {}) {
  try {
    const fetchReq = bypassHttpCache && typeof Request !== 'undefined' && request instanceof Request
      ? new Request(request, { cache: 'no-cache' })
      : request
    const response = await liveRequest(fetchReq)
    if (cache && response.ok && response.headers.get('Content-Type')?.includes('application/json'))
      await saveApiResponse(cache, request, response).catch(() => {})
    return response
  }
  catch {
    return await cache?.match(request) || offlineApiResponse()
  }
}

async function saveApiResponse(cache, request, response) {
  const clone = response.clone()
  try {
    const payload = await clone.clone().json()
    if (payload && payload.success === false)
      return
  }
  catch {
    return
  }
  const headers = new Headers(response.headers)
  headers.set('X-Cached-At', String(Date.now()))
  const stamped = new Response(await clone.arrayBuffer(), {
    status: response.status,
    headers,
  })
  await cache.put(request, stamped)
}

function isBirdDetailPath(pathname) {
  return /^\/v1\.0\/birds\/\d+$/.test(pathname)
}

function isCatalogRequest(url) {
  return url.pathname === '/v1.0/birds/groups'
    || isBirdDetailPath(url.pathname)
    || (url.pathname === '/v1.0/birds' && !url.searchParams.has('search'))
}

async function hasPendingImages(response, pathname) {
  if (!response || !isBirdDetailPath(pathname))
    return false
  try {
    const payload = await response.clone().json()
    const meta = payload?.data?.meta
    return Array.isArray(meta?.images) && meta.images.length === 0 && meta.imageStatus !== 'no_images_available'
  }
  catch {
    return false
  }
}

function respondToCatalog(event, pathname) {
  const cache = caches.open(API_CACHE)
  const cachedState = cache.then(async (c) => {
    const response = await c.match(event.request)
    const pendingImages = await hasPendingImages(response, pathname)
    return { cache: c, response, pendingImages }
  })
  const refresh = cachedState.then(({ cache: c, response, pendingImages }) => {
    const expired = !response || Date.now() - Number(response.headers.get('X-Cached-At') || 0) >= TTL
    if (pendingImages || expired)
      return apiResponse(event.request, c, { bypassHttpCache: Boolean(response) })
  })
  event.waitUntil(refresh)
  event.respondWith(cachedState.then(({ response, pendingImages }) =>
    (!response || pendingImages) ? refresh : response,
  ))
}

function respondToApi(event, pathname) {
  if (pathname === '/v1.0/birds/daily' || pathname === '/v1.0/birds/discover' || pathname === '/v1.0/birds')
    event.respondWith(caches.open(API_CACHE).then(cache => apiResponse(event.request, cache)))
  else
    event.respondWith(apiResponse(event.request))
}

async function navigate(request) {
  try {
    return await liveRequest(request)
  }
  catch {
    const cache = await caches.open(SHELL_CACHE)
    return await cache.match('/') || new Response('FeatherBase is offline.', { status: 503 })
  }
}

async function shellAsset(request, url) {
  if (ON_DEMAND_ASSET_RE.test(url.pathname)) {
    const hdCache = await caches.open(HD_VOICE_RUNTIME_CACHE)
    const cached = await hdCache.match(request)
    if (cached)
      return cached
    const response = await fetch(request)
    if (response.ok)
      await hdCache.put(request, response.clone()).catch(() => {})
    return response
  }
  const cache = await caches.open(SHELL_CACHE)
  const current = await cache.match(request)
  if (current)
    return current
  if (url.pathname.startsWith('/assets/')) {
    const previous = await caches.match(request)
    if (previous)
      return previous
  }
  return fetch(request)
}

globalThis.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET')
    return
  if (dataFiles.includes(url.href)) {
    respondToCatalog(event, url.pathname)
    return
  }
  if (![globalThis.location.origin, API_ORIGIN].includes(url.origin))
    return
  if (isCatalogRequest(url)) {
    respondToCatalog(event, url.pathname)
  }
  else if (url.pathname.startsWith('/v1.0/') || url.pathname === '/_health') {
    respondToApi(event, url.pathname)
  }
  else if (request.mode === 'navigate') {
    event.respondWith(navigate(request))
  }
  else if (url.pathname.startsWith('/assets/') || shellFiles.includes(url.pathname)) {
    event.respondWith(shellAsset(request, url))
  }
})
