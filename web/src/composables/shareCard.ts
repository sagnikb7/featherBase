import { formatBirdSize, formatSerial } from './format'
import { getIucnStatusLabel } from './iucn'
import { RARITY_TINT_PERCENT, getRarity } from './rarity'
import type { Bird } from '~/types/common'

const APP_URL = 'featherbase.netlify.app'
const WIDTH = 630
const HEIGHT = 880
const SCALE = 2
const GUTTER = 28
const CONTENT_WIDTH = WIDTH - GUTTER * 2
const MASTHEAD_HEIGHT = 62
const PHOTO_HEIGHT = 400
const NAME_BASELINE = MASTHEAD_HEIGHT + PHOTO_HEIGHT + 52
const FOOTER_TOP = 822
const NAME_FONT = '600 48px Newsreader, Georgia, serif'
const SCIENTIFIC_NAME_FONT = 'italic 400 24px Newsreader, Georgia, serif'
const LABEL_FONT = '600 17px Manrope, sans-serif'
const VALUE_FONT = '500 20px Manrope, sans-serif'
const SERIAL_FONT = '500 20px "DM Mono", monospace'

// The exported card keeps FeatherBase's paper palette in every app theme.
const PALETTE = {
  paper: '#f5f3ec',
  forest: '#12392d',
  mastheadText: '#fffefa',
  ink: '#17261f',
  muted: '#354a40',
  accent: '#17503d',
  divider: '#d3dbd0',
  photoSurface: '#e1e8dd',
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('fail'))
    img.src = src
  })
}

function ellipsis(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max)
    return text
  let t = text
  while (t.length > 0 && ctx.measureText(`${t}…`).width > max)
    t = t.slice(0, -1)
  return `${t}…`
}

function twoLines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  if (ctx.measureText(text).width <= width)
    return [text]

  const words = text.trim().split(/\s+/)
  let firstLine = words.shift() ?? ''
  while (words.length && ctx.measureText(`${firstLine} ${words[0]}`).width <= width)
    firstLine += ` ${words.shift()}`

  return [firstLine, words.join(' ')].filter(Boolean).map(line => ellipsis(ctx, line, width))
}

function rule(ctx: CanvasRenderingContext2D, y: number) {
  ctx.fillStyle = PALETTE.divider
  ctx.fillRect(GUTTER, y, CONTENT_WIDTH, 1)
}

async function drawPhoto(ctx: CanvasRenderingContext2D, imageUrl: string) {
  ctx.save()
  ctx.fillStyle = PALETTE.photoSurface
  ctx.fillRect(0, MASTHEAD_HEIGHT, WIDTH, PHOTO_HEIGHT)

  if (imageUrl) {
    const paths = [imageUrl, `/v1.0/birds/image-proxy?url=${encodeURIComponent(imageUrl)}`]
    for (const path of paths) {
      try {
        const img = await loadImg(path)
        const scale = Math.min(img.naturalWidth / WIDTH, img.naturalHeight / PHOTO_HEIGHT)
        const width = WIDTH * scale
        const height = PHOTO_HEIGHT * scale
        const x = (img.naturalWidth - width) / 2
        const y = (img.naturalHeight - height) / 2
        ctx.drawImage(img, x, y, width, height, 0, MASTHEAD_HEIGHT, WIDTH, PHOTO_HEIGHT)
        ctx.restore()
        return
      }
      catch { /* Try the image proxy before drawing the fallback. */ }
    }
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = VALUE_FONT
  ctx.fillStyle = PALETTE.muted
  ctx.fillText('No photo available', WIDTH / 2, MASTHEAD_HEIGHT + PHOTO_HEIGHT / 2)
  ctx.restore()
}

function drawMasthead(ctx: CanvasRenderingContext2D, bird: Bird, botd: boolean) {
  const baseline = 39
  ctx.fillStyle = PALETTE.forest
  ctx.fillRect(0, 0, WIDTH, MASTHEAD_HEIGHT)
  ctx.fillStyle = PALETTE.mastheadText
  ctx.font = '600 29px Newsreader, Georgia, serif'
  ctx.fillText('FeatherBase', GUTTER, baseline)

  ctx.textAlign = 'right'
  ctx.font = SERIAL_FONT
  const serial = formatSerial(bird.serialNumber)
  const serialWidth = ctx.measureText(serial).width
  ctx.fillText(serial, WIDTH - GUTTER, baseline)
  if (botd) {
    ctx.font = LABEL_FONT
    ctx.fillText('Bird of the Day', WIDTH - GUTTER - serialWidth - 28, baseline)
  }
  ctx.textAlign = 'left'
}

function drawIdentity(ctx: CanvasRenderingContext2D, bird: Bird) {
  ctx.font = NAME_FONT
  ctx.fillStyle = PALETTE.ink
  const name = twoLines(ctx, bird.name, CONTENT_WIDTH)
  name.forEach((line, index) => ctx.fillText(line, GUTTER, NAME_BASELINE + index * 45))

  const lastNameBaseline = NAME_BASELINE + (name.length - 1) * 45
  ctx.font = SCIENTIFIC_NAME_FONT
  ctx.fillStyle = PALETTE.muted
  ctx.fillText(ellipsis(ctx, bird.scientificName, CONTENT_WIDTH), GUTTER, lastNameBaseline + 31)

  const statusLabel = getIucnStatusLabel(bird.iucnStatus)
  const status = statusLabel ? `${bird.iucnStatus} ${statusLabel}` : ''
  const metaBaseline = lastNameBaseline + 65
  ctx.font = LABEL_FONT
  const statusWidth = status ? ctx.measureText(status).width + 20 : 0
  ctx.fillText(ellipsis(ctx, bird.commonGroup, CONTENT_WIDTH - statusWidth), GUTTER, metaBaseline)
  if (status) {
    ctx.textAlign = 'right'
    ctx.fillStyle = PALETTE.accent
    ctx.fillText(status, WIDTH - GUTTER, metaBaseline)
    ctx.textAlign = 'left'
  }

  rule(ctx, metaBaseline + 18)
  return Math.max(613, metaBaseline + 42)
}

function drawFacts(ctx: CanvasRenderingContext2D, bird: Bird, top: number) {
  const bestSeenAt = Array.isArray(bird.bestSeenAt) ? bird.bestSeenAt.join(', ') : bird.bestSeenAt
  const size = formatBirdSize(bird.size, bird.lengthCm, bird.sizeRange)
  const facts = [
    ['Habitat', bird.habitat?.join(', ')],
    ['Size', [size.label, size.length].filter(Boolean).join(' · ')],
    ['Diet', bird.diet?.join(', ')],
    ['Best seen at', bestSeenAt],
  ].filter(([, value]) => value)
  const gap = 28
  const width = (CONTENT_WIDTH - gap) / 2

  facts.forEach(([label, value], index) => {
    const x = GUTTER + (index % 2) * (width + gap)
    const y = top + Math.floor(index / 2) * 78
    ctx.font = LABEL_FONT
    ctx.fillStyle = PALETTE.muted
    ctx.fillText(label, x, y)
    ctx.font = VALUE_FONT
    ctx.fillStyle = PALETTE.ink
    twoLines(ctx, value, width).forEach((line, row) => ctx.fillText(line, x, y + 26 + row * 23))
  })
}

export async function generateCard(bird: Bird, imageUrl: string, botd = false): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = HEIGHT * SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx)
    throw new Error('Could not start the bird card renderer')

  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = PALETTE.paper
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  const fonts = [NAME_FONT, SCIENTIFIC_NAME_FONT, LABEL_FONT, VALUE_FONT, SERIAL_FONT]
  await Promise.all([
    drawPhoto(ctx, imageUrl),
    Promise.allSettled(fonts.map(font => document.fonts?.load(font))),
  ])

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  drawMasthead(ctx, bird, botd)
  drawFacts(ctx, bird, drawIdentity(ctx, bird))

  rule(ctx, FOOTER_TOP)
  const rarity = getRarity(bird.rarity)
  ctx.font = '600 16px Manrope, sans-serif'
  ctx.save()
  ctx.globalAlpha = RARITY_TINT_PERCENT / 100
  ctx.fillStyle = rarity.color
  ctx.beginPath()
  ctx.roundRect(GUTTER, 838, ctx.measureText(rarity.label).width + 36, 26, 13)
  ctx.fill()
  ctx.restore()

  ctx.fillStyle = rarity.color
  ctx.beginPath()
  ctx.arc(GUTTER + 12, 851, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillText(rarity.label, GUTTER + 23, 856)
  ctx.textAlign = 'right'
  ctx.fillStyle = PALETTE.accent
  ctx.fillText(APP_URL, WIDTH - GUTTER, 856)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob)
        resolve(blob)
      else
        reject(new Error('Could not create the bird card'))
    }, 'image/png')
  })
}

export async function prepareBirdCard(bird: Bird, imageUrl: string, botd = false) {
  const blob = await generateCard(bird, imageUrl, botd)
  const file = new File([blob], `featherbase-${bird.serialNumber}.png`, { type: 'image/png' })
  return {
    title: `${bird.name} — FeatherBase`,
    text: `Check out ${bird.name} on FeatherBase`,
    url: `https://${APP_URL}/bird/${bird.serialNumber}`,
    files: [file],
  }
}

export async function sharePreparedBirdCard(card: Awaited<ReturnType<typeof prepareBirdCard>>, deferNative = false) {
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: card.files })) {
    if (deferNative && navigator.userActivation?.isActive === false)
      return 'ready'

    try {
      await navigator.share(card)
      return 'shared'
    }
    catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError')
        return 'cancelled'
      if (deferNative && error instanceof DOMException && error.name === 'NotAllowedError')
        return 'ready'
      // Browsers that reject native sharing can still save a PNG.
    }
  }

  const [file] = card.files
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}

export async function shareBirdCard(bird: Bird, imageUrl: string, botd = false) {
  return sharePreparedBirdCard(await prepareBirdCard(bird, imageUrl, botd))
}
