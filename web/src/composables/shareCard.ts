import { formatSerial } from './format'
import { getIucnStatusLabel } from './iucn'
import { RARITY_TINT_PERCENT, getRarity } from './rarity'
import type { Bird } from '~/types/common'

const APP_URL = 'featherbase.netlify.app'
const WIDTH = 630
const HEIGHT = 880
const SCALE = 2
const GUTTER = 28
const CONTENT_WIDTH = WIDTH - GUTTER * 2
const PHOTO_HEIGHT = 404

// The exported card keeps FeatherBase's paper palette in every app theme.
const PALETTE = {
  paper: '#f5f3ec',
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

function nameLines(ctx: CanvasRenderingContext2D, name: string) {
  if (ctx.measureText(name).width <= CONTENT_WIDTH)
    return [name]

  const words = name.split(/\s+/)
  let firstLine = words.shift() ?? ''
  while (words.length && ctx.measureText(`${firstLine} ${words[0]}`).width <= CONTENT_WIDTH)
    firstLine += ` ${words.shift()}`

  return [firstLine, words.join(' ')].filter(Boolean).map(line => ellipsis(ctx, line, CONTENT_WIDTH))
}

function rule(ctx: CanvasRenderingContext2D, y: number) {
  ctx.fillStyle = PALETTE.divider
  ctx.fillRect(GUTTER, y, CONTENT_WIDTH, 1)
}

async function drawPhoto(ctx: CanvasRenderingContext2D, imageUrl: string) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(GUTTER, GUTTER, CONTENT_WIDTH, PHOTO_HEIGHT, 16)
  ctx.clip()
  ctx.fillStyle = PALETTE.photoSurface
  ctx.fillRect(GUTTER, GUTTER, CONTENT_WIDTH, PHOTO_HEIGHT)

  if (imageUrl) {
    const paths = [imageUrl, `/v1.0/birds/image-proxy?url=${encodeURIComponent(imageUrl)}`]
    for (const path of paths) {
      try {
        const img = await loadImg(path)
        const scale = Math.max(CONTENT_WIDTH / img.width, PHOTO_HEIGHT / img.height)
        const width = img.width * scale
        const height = img.height * scale
        ctx.drawImage(img, GUTTER + (CONTENT_WIDTH - width) / 2, GUTTER + (PHOTO_HEIGHT - height) / 2, width, height)
        ctx.restore()
        return
      }
      catch { /* Try the image proxy before drawing the fallback. */ }
    }
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '500 18px Manrope, sans-serif'
  ctx.fillStyle = PALETTE.muted
  ctx.fillText('No photo available', WIDTH / 2, GUTTER + PHOTO_HEIGHT / 2)
  ctx.restore()
}

function drawFacts(ctx: CanvasRenderingContext2D, bird: Bird, y: number) {
  const bestSeenAt = Array.isArray(bird.bestSeenAt) ? bird.bestSeenAt.join(', ') : bird.bestSeenAt
  const facts = [
    ['Habitat', bird.habitat?.join(', ')],
    ['Size', bird.size && [bird.size, bird.lengthCm ? `${bird.lengthCm} cm` : bird.sizeRange].filter(Boolean).join(' · ')],
    ['Diet', bird.diet?.join(', ')],
    ['Best seen at', bestSeenAt],
  ]
  const valueOffset = GUTTER + 124

  for (const [label, value] of facts) {
    if (!value)
      continue
    ctx.font = '600 15px Manrope, sans-serif'
    ctx.fillStyle = PALETTE.muted
    ctx.fillText(label, GUTTER, y)
    ctx.font = '400 17px Manrope, sans-serif'
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(ellipsis(ctx, value, WIDTH - valueOffset - GUTTER), valueOffset, y)
    y += 29
  }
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
  await drawPhoto(ctx, imageUrl)

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = '500 17px "DM Mono", monospace'
  const serial = formatSerial(bird.serialNumber)
  ctx.beginPath()
  ctx.roundRect(GUTTER, 444, ctx.measureText(serial).width + 16, 28, 4)
  ctx.fillStyle = PALETTE.photoSurface
  ctx.fill()
  ctx.fillStyle = PALETTE.muted
  ctx.fillText(serial, GUTTER + 8, 464)

  if (botd) {
    ctx.textAlign = 'right'
    ctx.font = '600 16px Manrope, sans-serif'
    ctx.fillStyle = PALETTE.accent
    ctx.fillText('Bird of the Day', WIDTH - GUTTER, 465)
    ctx.textAlign = 'left'
  }

  ctx.font = '600 42px Newsreader, Georgia, serif'
  ctx.fillStyle = PALETTE.ink
  let y = 512
  for (const line of nameLines(ctx, bird.name)) {
    ctx.fillText(line, GUTTER, y)
    y += 42
  }

  ctx.font = 'italic 400 21px Newsreader, Georgia, serif'
  ctx.fillStyle = PALETTE.muted
  ctx.fillText(ellipsis(ctx, bird.scientificName, CONTENT_WIDTH), GUTTER, y - 12)

  const statusLabel = getIucnStatusLabel(bird.iucnStatus)
  const status = statusLabel ? `${bird.iucnStatus} ${statusLabel}` : ''
  ctx.font = '500 16px Manrope, sans-serif'
  const statusWidth = status ? ctx.measureText(status).width + 16 : 0
  ctx.fillText(ellipsis(ctx, bird.commonGroup, CONTENT_WIDTH - statusWidth), GUTTER, y + 19)
  if (status) {
    ctx.textAlign = 'right'
    ctx.fillText(status, WIDTH - GUTTER, y + 19)
    ctx.textAlign = 'left'
  }
  rule(ctx, y + 35)
  drawFacts(ctx, bird, y + 63)

  rule(ctx, 822)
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
