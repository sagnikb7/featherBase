const release = JSON.parse('__FEATHERBASE_RELEASE__')
const SHELL_PREFIX = 'featherbase-shell-'
const SHELL_CACHE = SHELL_PREFIX + release.id
const DATA_CACHE = 'featherbase-data-v1'
const HD_VOICE_RUNTIME_CACHE = 'featherbase-hd-voice-runtime'
const ON_DEMAND_ASSET_RE = /^\/assets\/(?:kokoro|ort-wasm)/
const TTL = 5 * 60 * 1000
const APP_PAGE_RE = /^\/(?:settings|bird\/\d+)?$/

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
  const cache = await caches.open(DATA_CACHE)
  await Promise.allSettled(dataFiles.map(async (url) => {
    const response = await fetch(url)
    if (isData(response))
      await saveResponse(cache, url, response)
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
    const oldDataCaches = keys.filter(key => /^featherbase-(?:api|data)-v\d+$/.test(key) && key !== DATA_CACHE)
    const oldShells = keys
      .filter(key => key.startsWith(SHELL_PREFIX) && key !== SHELL_CACHE)
      .sort()
    // Keep the immediately preceding shell release for open tabs still on its lazy chunks.
    await Promise.all([
      ...legacyShells.map(key => caches.delete(key)),
      ...oldDataCaches.map(key => caches.delete(key)),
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

// A missing file can come back as the app's own HTML with status 200.
function isData(response) {
  return response.ok && Boolean(response.headers.get('Content-Type')?.includes('json'))
}

async function saveResponse(cache, request, response) {
  const headers = new Headers(response.headers)
  headers.set('X-Cached-At', String(Date.now()))
  await cache.put(request, new Response(await response.clone().arrayBuffer(), { status: response.status, headers }))
}

// Opens data from the saved copy and refreshes it in the background once it is older than TTL.
function respondToData(event) {
  const saved = caches.open(DATA_CACHE).then(async cache => ({ cache, response: await cache.match(event.request) }))
  const refresh = saved.then(async ({ cache, response }) => {
    if (response && Date.now() - Number(response.headers.get('X-Cached-At') || 0) < TTL)
      return
    const fresh = await liveRequest(new Request(event.request, { cache: 'no-cache' }))
    if (isData(fresh))
      await saveResponse(cache, event.request, fresh).catch(() => {})
    return fresh
  })
  event.waitUntil(refresh.catch(() => {}))
  event.respondWith(saved.then(({ response }) => response ?? refresh))
}

// App pages all use the same HTML, so open the copy that belongs to this release. A newer release
// installs in the background and the app then offers to reload.
async function openAppPage(request) {
  const cache = await caches.open(SHELL_CACHE)
  return await cache.match('/') || navigate(request)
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
    respondToData(event)
    return
  }
  if (url.origin !== globalThis.location.origin)
    return
  if (request.mode === 'navigate') {
    event.respondWith(APP_PAGE_RE.test(url.pathname) ? openAppPage(request) : navigate(request))
  }
  else if (url.pathname.startsWith('/assets/') || shellFiles.includes(url.pathname)) {
    event.respondWith(shellAsset(request, url))
  }
})
