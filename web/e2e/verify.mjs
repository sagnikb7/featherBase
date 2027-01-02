/* eslint-disable no-console */
/**
 * Standalone Playwright E2E verification suite for FeatherBase (invoked manually or by AI agents).
 * Registered as a standalone entry in .fallowrc.json; runs against a live server (default http://localhost:8888):
 *   node web/e2e/verify.mjs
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

async function main() {
  const browser = await chromium.launch({
    executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
    headless: true,
  })
  const consoleErrors = []
  const pageErrors = []
  const cspViolations = []

  try {
    // ── 1. API contract & search ranking checks ──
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

    const b417 = await fetch(`${BASE}/v1.0/birds/417`).then(r => r.json())
    assert.ok(Array.isArray(b417.data.colors), 'colors must be an array')
    assert.deepEqual(b417.taxonomyCounts, { order: 31, family: 3, group: 3 })
    console.log('✓ API search, ranking, colors[], and taxonomyCounts')

    // ── 2. Service worker & static Cache-Control headers ──
    const swRes = await fetch(`${BASE}/sw.js`)
    assert.equal(swRes.headers.get('cache-control'), 'no-cache')
    const swText = await swRes.text()
    assert.ok(swText.includes('fonts/fonts.css'), 'sw.js should precache self-hosted fonts')
    assert.ok(!/kokoro|ort-wasm/.test(swText.split('\n')[0]), 'sw.js must NOT precache Kokoro/WASM')
    console.log('✓ Service worker precache and Cache-Control headers')

    // ── 3. Mobile viewport (390×844) ──
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const mPage = await mobileCtx.newPage()
    mPage.on('console', (msg) => {
      if (msg.type() === 'error')
        consoleErrors.push(`[mobile] ${msg.text()}`)
      if (/content security policy|csp/i.test(msg.text()))
        cspViolations.push(`[mobile] ${msg.text()}`)
    })
    mPage.on('pageerror', err => pageErrors.push(`[mobile] ${err.message}`))

    // Settings HD Voice card check
    await mPage.goto(`${BASE}/settings`, { waitUntil: 'networkidle' })
    const settingsText = await mPage.textContent('body')
    assert.ok(!/kokoro|af_heart/i.test(settingsText), 'Settings copy must not leak internal model names')
    assert.ok(settingsText.includes('~95 MB one-time'), 'Settings should show ~95 MB one-time size')
    const cardBox = await mPage.locator('.spread-card').nth(1).boundingBox()
    const dlBtn = mPage.getByRole('button', { name: 'Download HD Voice' })
    const btnBox = await dlBtn.boundingBox()
    assert.ok(btnBox && cardBox && btnBox.x + btnBox.width <= cardBox.x + cardBox.width + 1, 'Download button must fit inside card')
    console.log('✓ Mobile Settings HD Voice copy & button layout')

    // Verify clicking Download hits HuggingFace without CSP block
    const hfRequests = []
    mPage.on('request', (req) => {
      if (/huggingface|hf\.co/.test(req.url()))
        hfRequests.push(req.url())
    })
    await dlBtn.click()
    await mPage.waitForTimeout(3500)
    assert.ok(hfRequests.length > 0, 'Download HD Voice must start fetching model from HuggingFace')
    assert.equal(cspViolations.length, 0, `CSP violations during HD Voice download: ${cspViolations.join('; ')}`)
    console.log(`✓ HD Voice download started cleanly (${hfRequests.length} HF requests, 0 CSP errors)`)

    // Bird #417 mobile checks
    await mPage.goto(`${BASE}/bird/417`, { waitUntil: 'networkidle' })
    await mPage.waitForSelector('.bird-share-cta-serial')
    assert.equal((await mPage.locator('.bird-share-cta-serial').textContent())?.trim(), '0417')
    const readMore = mPage.locator('.detail-callout-toggle')
    assert.ok(await readMore.isVisible(), 'Read more should appear on long mobile identification text')
    await readMore.click()
    assert.equal((await readMore.textContent())?.trim(), 'Show less')
    assert.deepEqual(await mPage.locator('.v3-lineage-count').allTextContents(), ['31', '3', '3'])
    console.log('✓ Mobile #417 fused share badge, collapsible callout, and taxonomy counts')

    // ── 4. Desktop viewport (1280×800) ──
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const dPage = await desktopCtx.newPage()
    dPage.on('console', (msg) => {
      if (msg.type() === 'error')
        consoleErrors.push(`[desktop] ${msg.text()}`)
      if (/content security policy|csp/i.test(msg.text()))
        cspViolations.push(`[desktop] ${msg.text()}`)
    })
    dPage.on('pageerror', err => pageErrors.push(`[desktop] ${err.message}`))

    // BOTD 3:2 aspect ratio check
    await dPage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    const botdMedia = await dPage.locator('.botd-media').first().boundingBox()
    if (botdMedia) {
      const ratio = botdMedia.width / botdMedia.height
      assert.ok(ratio >= 1.4 && ratio <= 1.6, `BOTD desktop media ratio should be ~3:2, got ${ratio.toFixed(2)}`)
      console.log(`✓ Desktop BOTD framing ratio (${ratio.toFixed(2)}:1)`)
    }

    // Bird #8 pill same row + left of dots
    await dPage.goto(`${BASE}/bird/8`, { waitUntil: 'networkidle' })
    await dPage.waitForSelector('.image-tags--toolbar .image-tag')
    const tagBox = await dPage.locator('.image-tags--toolbar').boundingBox()
    const dotsBox = await dPage.locator('.bird-gallery-toolbar .carousel-controls').boundingBox()
    assert.ok(tagBox && dotsBox && Math.abs((tagBox.y + tagBox.height / 2) - (dotsBox.y + dotsBox.height / 2)) < 4, 'Pill must align on same row as dots')
    assert.ok(tagBox.x < dotsBox.x, 'Pill must sit on left side of dots')
    console.log('✓ Desktop #8 image-tag pill aligned left on same row as dots')

    // Real PNG share card generation check on /bird/2 (force manual fallback so we can inspect the saved PNG)
    const shareCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true })
    await shareCtx.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true })
    })
    const sPage = await shareCtx.newPage()
    sPage.on('console', (msg) => {
      if (msg.type() === 'error')
        consoleErrors.push(`[share] ${msg.text()}`)
      if (/content security policy|csp/i.test(msg.text()))
        cspViolations.push(`[share] ${msg.text()}`)
    })
    sPage.on('pageerror', err => pageErrors.push(`[share] ${err.message}`))
    await sPage.goto(`${BASE}/bird/2`, { waitUntil: 'networkidle' })
    await sPage.locator('.bird-share-cta').click()
    await sPage.waitForSelector('.card-share-options, .bird-share-note', { timeout: 10000 })
    const shareNote = await sPage.locator('.bird-share-note').textContent().catch(() => '')
    assert.ok(!/couldn’t prepare/i.test(shareNote || ''), `Share card failed: ${shareNote}`)
    const saveBtn = sPage.getByRole('button', { name: /save card image/i })
    assert.ok(await saveBtn.isVisible(), 'Save card image button should appear when navigator.share is unavailable')
    const [dl] = await Promise.all([
      sPage.waitForEvent('download', { timeout: 10000 }),
      saveBtn.click(),
    ])
    const dlPath = '/tmp/featherbase-e2e-card.png'
    await dl.saveAs(dlPath)
    const size = fs.statSync(dlPath).size
    assert.ok(size > 10_000, `Expected PNG > 10KB, got ${size}`)
    console.log(`✓ Desktop #2 share card PNG generated (${(size / 1024).toFixed(1)} KB)`)
    await shareCtx.close()

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`)
    assert.equal(cspViolations.length, 0, `CSP violations: ${cspViolations.join('; ')}`)
    console.log('✓ Zero page errors & zero CSP violations')
  }
  finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error('E2E FAILED:', err)
  process.exit(1)
})
