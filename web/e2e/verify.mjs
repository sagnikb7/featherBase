/* eslint-disable no-console */
/**
 * Standalone Playwright E2E verification suite for FeatherBase (invoked manually or by AI agents).
 * Registered as a standalone entry in .fallowrc.json; runs against a live server (default http://localhost:8888):
 *   pnpm test:e2e
 */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import process from 'node:process'

const require = createRequire(import.meta.url)
const playwrightPath = process.env.PLAYWRIGHT_PATH
  || '/Users/sagnikbetal/Downloads/product-build-toolkit-0.2.0/node_modules/playwright'
const { chromium } = require(playwrightPath)

const BASE = process.env.E2E_BASE_URL || 'http://localhost:8888'
const CHROME_PATH = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const VIEWPORT_MATRIX = [
  { name: 'compact-android-360x640', width: 360, height: 640, kind: 'phone' },
  { name: 'iphone-se-375x667', width: 375, height: 667, kind: 'phone' },
  { name: 'iphone-safari-bar-390x700', width: 390, height: 700, kind: 'phone' },
  { name: 'iphone-std-393x801', width: 393, height: 801, kind: 'phone' },
  { name: 'iphone-pro-max-430x932', width: 430, height: 932, kind: 'phone' },
  { name: 'ipad-768x1024', width: 768, height: 1024, kind: 'tablet' },
  { name: 'laptop-1280x740', width: 1280, height: 740, kind: 'desktop' },
  { name: 'macbook-chrome-bar-1440x780', width: 1440, height: 780, kind: 'desktop' },
]

async function main() {
  const browser = await chromium.launch({
    executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
    headless: true,
  })
  const consoleErrors = []
  const pageErrors = []
  const cspViolations = []

  try {
    // ── 1. API contract, Daily Discover & search ranking checks ──
    const osprey = await fetch(`${BASE}/v1.0/birds?search=osprey&size=3`).then(r => r.json())
    assert.equal(osprey.data[0]?.serialNumber, 418, 'osprey should rank #418 first')

    const eagle = await fetch(`${BASE}/v1.0/birds?search=eagle&size=5`).then(r => r.json())
    assert.ok(eagle.pagination.total >= 20, 'eagle search should return catalog eagles')

    const numeric = await fetch(`${BASE}/v1.0/birds?search=417`).then(r => r.json())
    assert.deepEqual(numeric.data.map(b => b.serialNumber), [417])

    const grey = await fetch(`${BASE}/v1.0/birds?search=grey%20francolin`).then(r => r.json())
    assert.ok(grey.data.some(b => /gr[ae]y francolin/i.test(b.name)), 'grey should match Gray Francolin')
    const gray = await fetch(`${BASE}/v1.0/birds?search=gray%20francolin`).then(r => r.json())
    assert.ok(gray.data.some(b => /gr[ae]y francolin/i.test(b.name)), 'gray should match Gray Francolin')

    const discover = await fetch(`${BASE}/v1.0/birds/discover`).then(r => r.json())
    assert.equal(discover.success, true, '/v1.0/birds/discover must return success: true')
    assert.equal(discover.data.palette.previewBirds.length, 4, 'Plumage Spotlight must include 4 preview birds')

    const b417 = await fetch(`${BASE}/v1.0/birds/417`).then(r => r.json())
    assert.ok(Array.isArray(b417.data.colors), 'colors must be an array')
    assert.deepEqual(b417.taxonomyCounts, { order: 31, family: 3, group: 3 })
    assert.ok(b417.taxonomyMeta?.order?.description, 'taxonomyMeta.order.description must be populated')
    console.log('✓ API search, Daily Discover, colors[], taxonomyCounts, and taxonomyMeta')

    // ── 2. Service worker & static Cache-Control headers ──
    const swRes = await fetch(`${BASE}/sw.js`)
    assert.equal(swRes.headers.get('cache-control'), 'no-cache')
    const swText = await swRes.text()
    assert.ok(swText.includes('fonts/fonts.css'), 'sw.js should precache self-hosted fonts')
    assert.ok(!/kokoro|ort-wasm/.test(swText.split('\n')[0]), 'sw.js must NOT precache Kokoro/WASM')
    console.log('✓ Service worker precache and Cache-Control headers')

    // ── 3. Multi-Viewport First-Screen Fold & Zero-Bisection Guard (Home, Bird Detail, Settings) ──
    for (const vp of VIEWPORT_MATRIX) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.kind === 'phone',
      })
      await ctx.addInitScript(() => {
        localStorage.setItem('featherbase-settings', JSON.stringify({ theme: 'dark' }))
        localStorage.setItem('featherbase-install-dismissed', String(Date.now()))
      })
      const page = await ctx.newPage()
      page.on('console', (msg) => {
        if (msg.type() === 'error')
          consoleErrors.push(`[${vp.name}] ${msg.text()}`)
        if (/content security policy|csp/i.test(msg.text()))
          cspViolations.push(`[${vp.name}] ${msg.text()}`)
      })
      page.on('pageerror', err => pageErrors.push(`[${vp.name}] ${err.message}`))

      // 3a. Home page: Plumage Spotlight cards must fit 100% uncut above bottom boundary; Field Insight must stay below
      await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
      await page.waitForSelector('.discover-palette .discover-photo-card')
      const homeMetrics = await page.evaluate((isDesktop) => {
        const boundary = isDesktop
          ? window.innerHeight
          : Math.round(document.querySelector('.site-nav').getBoundingClientRect().top)
        const palBottom = Math.round(document.querySelector('.discover-palette').getBoundingClientRect().bottom)
        const cardsBottom = Math.max(
          ...Array.from(document.querySelectorAll('.discover-photo-card')).map(el => Math.round(el.getBoundingClientRect().bottom)),
        )
        const insightTop = Math.round(document.querySelector('.discover-insight').getBoundingClientRect().top)
        return { boundary, palBottom, cardsBottom, insightTop }
      }, vp.kind === 'desktop')
      assert.ok(
        homeMetrics.palBottom <= homeMetrics.boundary + 1 && homeMetrics.cardsBottom <= homeMetrics.boundary + 1,
        `[${vp.name}] Home Plumage Spotlight (pal=${homeMetrics.palBottom}, cards=${homeMetrics.cardsBottom}) must fit inside ${homeMetrics.boundary}`,
      )
      assert.ok(
        homeMetrics.insightTop >= homeMetrics.boundary - 1,
        `[${vp.name}] Home Field Insight (${homeMetrics.insightTop}) must not peek above ${homeMetrics.boundary}`,
      )

      // 3b. Bird Detail page (#464 Red Kite & #597 Collared Falconet): zero bisection of Diet / Habitat
      await page.goto(`${BASE}/bird/464`, { waitUntil: 'networkidle' })
      await page.waitForSelector('.intro-meta')
      if (vp.kind === 'phone') {
        const birdMetrics = await page.evaluate(() => {
          const navTop = Math.round(document.querySelector('.site-nav').getBoundingClientRect().top)
          const metaBottom = Math.round(document.querySelector('.intro-meta').getBoundingClientRect().bottom)
          const dietTop = Math.round(document.querySelector('.bird-diet').getBoundingClientRect().top)
          return { navTop, metaBottom, dietTop }
        })
        assert.ok(
          birdMetrics.metaBottom <= birdMetrics.navTop + 1,
          `[${vp.name}] Bird #464 Plumage/Specs (${birdMetrics.metaBottom}) must fit above nav (${birdMetrics.navTop})`,
        )
        assert.ok(
          birdMetrics.dietTop >= birdMetrics.navTop - 1,
          `[${vp.name}] Bird #464 Diet (${birdMetrics.dietTop}) must not intersect above nav (${birdMetrics.navTop})`,
        )
      }
      else if (vp.kind === 'desktop') {
        await page.goto(`${BASE}/bird/597`, { waitUntil: 'networkidle' })
        const deskBird = await page.evaluate(() => {
          const vh = window.innerHeight
          const habBottom = Math.round(document.querySelector('.bird-habitat').getBoundingClientRect().bottom)
          const fieldNotes = document.querySelector('.bird-field-notes')
          const secondPanel = fieldNotes || document.querySelector('.bird-diet')
          const secondBottom = secondPanel ? Math.round(secondPanel.getBoundingClientRect().bottom) : habBottom
          const secondLabel = fieldNotes ? 'Field Notes' : 'Diet'
          return { vh, habBottom, secondBottom, secondLabel }
        })
        assert.ok(
          deskBird.habBottom <= deskBird.vh + 1 && deskBird.secondBottom <= deskBird.vh + 1,
          `[${vp.name}] Desktop Bird #597 Habitat (${deskBird.habBottom}) and ${deskBird.secondLabel} (${deskBird.secondBottom}) must fit inside ${deskBird.vh}`,
        )
      }

      // 3c. Settings page: must fit in 1 screen with zero vertical scrolling required
      await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' })
      const settingsMetrics = await page.evaluate((isDesktop) => {
        const boundary = isDesktop
          ? window.innerHeight
          : Math.round(document.querySelector('.site-nav').getBoundingClientRect().top)
        const footerBottom = Math.round(document.querySelector('.settings-footer').getBoundingClientRect().bottom)
        const canScroll = document.documentElement.scrollHeight > window.innerHeight + 1
        return { boundary, footerBottom, scrollH: document.documentElement.scrollHeight, vh: window.innerHeight, canScroll }
      }, vp.kind === 'desktop')
      assert.ok(
        settingsMetrics.footerBottom <= settingsMetrics.boundary + 1,
        `[${vp.name}] Settings footer (${settingsMetrics.footerBottom}) must fit above ${settingsMetrics.boundary}`,
      )
      assert.equal(
        settingsMetrics.canScroll,
        false,
        `[${vp.name}] Settings must fit without scrolling (scrollH=${settingsMetrics.scrollH}, vh=${settingsMetrics.vh})`,
      )

      await ctx.close()
      console.log(`✓ Viewport layout & zero-bisection verified on ${vp.name}`)
    }

    // ── 4. Fresh-Load Dark Mode Default & Exploration-Triggered PWA Install Modal Check ──
    const pwaCtx = await browser.newContext({
      viewport: { width: 393, height: 801 },
      isMobile: true,
      colorScheme: 'light',
    })
    const pwaPage = await pwaCtx.newPage()
    await pwaPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    const defaultDark = await pwaPage.evaluate(() => ({
      hasDarkClass: document.documentElement.classList.contains('dark'),
      themeColor: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    }))
    assert.equal(defaultDark.hasDarkClass, true, 'Fresh load must default to dark mode even when OS prefers light')
    assert.equal(defaultDark.themeColor, '#0c1210', 'Fresh load theme-color meta must use dark canvas #0c1210')
    await pwaPage.evaluate(() => {
      const ev = new Event('beforeinstallprompt', { cancelable: true })
      ev.prompt = async () => {}
      ev.userChoice = Promise.resolve({ outcome: 'accepted' })
      window.dispatchEvent(ev)
    })
    assert.equal(await pwaPage.locator('.install-modal').count(), 0, 'Install modal must NOT ambush on initial load before exploring')
    // Start exploring by navigating to a species page
    await pwaPage.locator('.botd-card').click()
    await pwaPage.waitForSelector('.install-modal', { timeout: 5000 })
    assert.ok(await pwaPage.locator('.install-modal').isVisible(), 'Install modal must appear once user starts exploring')
    await pwaPage.getByRole('button', { name: 'Not now' }).click()
    assert.equal(await pwaPage.locator('.install-modal').count(), 0, 'Not now must dismiss install modal')
    await pwaCtx.close()
    console.log('✓ Fresh-load dark mode default & exploration-triggered PWA Install Modal verified')

    // ── 5. Mobile Detail Interactions & Optional HD Voice Check ──
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })
    await mobileCtx.addInitScript(() => {
      localStorage.setItem('featherbase-install-dismissed', String(Date.now()))
    })
    const mPage = await mobileCtx.newPage()
    await mPage.goto(`${BASE}/settings`, { waitUntil: 'networkidle' })
    const settingsText = await mPage.textContent('body')
    assert.ok(!/kokoro|af_heart/i.test(settingsText), 'Settings copy must not leak internal model names')
    const dlBtn = mPage.getByRole('button', { name: 'Download HD Voice' })
    if (await dlBtn.count() > 0) {
      assert.ok(settingsText.includes('~95 MB one-time'), 'Settings should show ~95 MB one-time size')
    }

    await mPage.goto(`${BASE}/bird/417`, { waitUntil: 'networkidle' })
    await mPage.waitForSelector('.bird-share-cta-serial')
    assert.equal((await mPage.locator('.bird-share-cta-serial').textContent())?.trim(), '0417')
    const readMore = mPage.locator('.detail-callout-toggle')
    assert.ok(await readMore.isVisible(), 'Read more should appear on long mobile identification text')
    await readMore.click()
    assert.equal((await readMore.textContent())?.trim(), 'Show less')
    assert.deepEqual(await mPage.locator('.v3-lineage-count').allTextContents(), ['31', '3', '3'])
    await mobileCtx.close()
    console.log('✓ Mobile #417 fused share badge, collapsible callout, and taxonomy counts')

    // ── 6. Desktop BOTD 3:2 Ratio, Toolbar Pill & Real PNG Share Card Export ──
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true })
    await desktopCtx.addInitScript(() => {
      localStorage.setItem('featherbase-install-dismissed', String(Date.now()))
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true })
    })
    const dPage = await desktopCtx.newPage()
    await dPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    const botdMedia = await dPage.locator('.botd-media').first().boundingBox()
    if (botdMedia) {
      const ratio = botdMedia.width / botdMedia.height
      assert.ok(ratio >= 1.4 && ratio <= 1.6, `BOTD desktop media ratio should be ~3:2, got ${ratio.toFixed(2)}`)
      console.log(`✓ Desktop BOTD framing ratio (${ratio.toFixed(2)}:1)`)
    }

    await dPage.goto(`${BASE}/bird/8`, { waitUntil: 'networkidle' })
    await dPage.waitForSelector('.image-tags--toolbar .image-tag')
    const tagBox = await dPage.locator('.image-tags--toolbar').boundingBox()
    const dotsBox = await dPage.locator('.bird-gallery-toolbar .carousel-controls').boundingBox()
    assert.ok(tagBox && dotsBox && Math.abs((tagBox.y + tagBox.height / 2) - (dotsBox.y + dotsBox.height / 2)) < 4, 'Pill must align on same row as dots')
    assert.ok(tagBox.x < dotsBox.x, 'Pill must sit on left side of dots')

    await dPage.goto(`${BASE}/bird/2`, { waitUntil: 'networkidle' })
    await dPage.locator('.bird-share-cta').click()
    await dPage.waitForSelector('.card-share-options, .bird-share-note', { timeout: 10000 })
    const saveBtn = dPage.getByRole('button', { name: /save card image/i })
    assert.ok(await saveBtn.isVisible(), 'Save card image button should appear when navigator.share is unavailable')
    const [dl] = await Promise.all([
      dPage.waitForEvent('download', { timeout: 10000 }),
      saveBtn.click(),
    ])
    const dlPath = '/tmp/featherbase-e2e-card.png'
    await dl.saveAs(dlPath)
    const size = fs.statSync(dlPath).size
    assert.ok(size > 10_000, `Expected PNG > 10KB, got ${size}`)
    console.log(`✓ Desktop #8 pill alignment & #2 share card PNG generated (${(size / 1024).toFixed(1)} KB)`)
    await desktopCtx.close()

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`)
    assert.equal(cspViolations.length, 0, `CSP violations: ${cspViolations.join('; ')}`)
    console.log('✓ ALL E2E CHECKS PASSED (zero page errors & zero CSP violations)')
  }
  finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error('E2E FAILED:', err)
  process.exit(1)
})
