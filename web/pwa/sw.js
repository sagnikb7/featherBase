const release = JSON.parse('__FEATHERBASE_RELEASE__')
const SHELL_PREFIX = 'featherbase-shell-'
const SHELL_CACHE = SHELL_PREFIX + release.id
const API_CACHE = 'featherbase-api-v3'
const TTL = 5 * 60 * 1000

const shellFiles = release.files.map(file => `/${file}`)

let offline = false

async function announceConnection(nextOffline) {
  if (offline === nextOffline)
    return
  offline = nextOffline
  const clients = await globalThis.clients.matchAll({ type: 'window' })
  for (const client of clients)
    client.postMessage({ type: offline ? 'NETWORK_OFFLINE' : 'NETWORK_ONLINE' })
}

globalThis.addEventListener('install', (event) => {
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
    const oldShells = keys.filter(key => key.startsWith(SHELL_PREFIX) || /^featherbase-v\d+$/.test(key))
      .filter(key => key !== SHELL_CACHE)
    // Keep the previous release's hashed files for tabs still running its UI.
    await Promise.all(oldShells.slice(0, -1).map(key => caches.delete(key)))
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

async function apiResponse(request, cache) {
  try {
    const response = await liveRequest(request)
    if (cache && response.ok && response.headers.get('Content-Type')?.includes('application/json'))
      await saveApiResponse(cache, request, response).catch(() => {})
    return response
  }
  catch {
    return await cache?.match(request) || offlineApiResponse()
  }
}

async function saveApiResponse(cache, request, response) {
  const headers = new Headers(response.headers)
  headers.set('X-Cached-At', String(Date.now()))
  const stamped = new Response(await response.clone().arrayBuffer(), {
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
      return apiResponse(event.request, c)
  })
  event.waitUntil(refresh)
  event.respondWith(cachedState.then(({ response, pendingImages }) =>
    (!response || pendingImages) ? refresh : response,
  ))
}

function respondToApi(event, pathname) {
  if (pathname === '/v1.0/birds/daily' || pathname === '/v1.0/birds')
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
  if (request.method !== 'GET' || url.origin !== globalThis.location.origin)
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
