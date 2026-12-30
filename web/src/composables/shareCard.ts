import { formatSerial } from './format'
import { RARITY_TINT_PERCENT, getRarity } from './rarity'
import type { Bird } from '~/types/common'

const APP_URL = 'featherbase.netlify.app'
const WIDTH = 630
const HEIGHT = 880
const SCALE = 2
const GUTTER = 28
const CONTENT_WIDTH = WIDTH - GUTTER * 2
const PHOTO_TOP = 82
const PHOTO_HEIGHT = 548
const NAME_BASELINE = 684
const FOOTER_TOP = 812
const NAME_FONT = '600 48px Newsreader, Georgia, serif'
const SCIENTIFIC_NAME_FONT = 'italic 400 24px Newsreader, Georgia, serif'
const LABEL_FONT = '600 17px Manrope, sans-serif'
const VALUE_FONT = '500 20px Manrope, sans-serif'
const SERIAL_FONT = '500 20px "DM Mono", monospace'

// The exported card keeps FeatherBase's paper palette in every app theme.
const PALETTE = {
  paper: '#f5f3ec',
  forest: '#12392d',
  ink: '#17261f',
  muted: '#354a40',
  accent: '#17503d',
  divider: '#d3dbd0',
  photoSurface: '#20382f',
  inset: '#fffefa',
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
  ctx.fillRect(GUTTER, PHOTO_TOP, CONTENT_WIDTH, PHOTO_HEIGHT)

  if (imageUrl) {
    const paths = [imageUrl, `/v1.0/birds/image-proxy?url=${encodeURIComponent(imageUrl)}`]
    for (const path of paths) {
      try {
        const img = await loadImg(path)
        const scale = Math.min(CONTENT_WIDTH / img.naturalWidth, PHOTO_HEIGHT / img.naturalHeight)
        const width = img.naturalWidth * scale
        const height = img.naturalHeight * scale
        const x = (WIDTH - width) / 2
        const y = PHOTO_TOP + (PHOTO_HEIGHT - height) / 2
        ctx.drawImage(img, x, y, width, height)
        ctx.restore()
        return
      }
      catch { /* Try the image proxy before drawing the fallback. */ }
    }
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = VALUE_FONT
  ctx.fillStyle = PALETTE.inset
  ctx.fillText('No photo available', WIDTH / 2, PHOTO_TOP + PHOTO_HEIGHT / 2)
  ctx.restore()
}

function drawMasthead(ctx: CanvasRenderingContext2D, bird: Bird, botd: boolean) {
  const baseline = 52
  ctx.fillStyle = PALETTE.forest
  ctx.font = '600 29px Newsreader, Georgia, serif'
  ctx.fillText('FeatherBase', GUTTER, baseline)
  rule(ctx, 66)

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
  drawIdentity(ctx, bird)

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
  ctx.fillText(`${APP_URL}/bird/${bird.serialNumber}`, WIDTH - GUTTER, 856)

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
    text: botd ? `Today’s bird on FeatherBase: ${bird.name}` : `Meet the ${bird.name} on FeatherBase`,
    url: `https://${APP_URL}/bird/${bird.serialNumber}`,
    files: [file],
  }
}

export async function sharePreparedBirdCard(card: Awaited<ReturnType<typeof prepareBirdCard>>) {
  if (navigator.userActivation?.isActive === false)
    return 'ready'

  const text = `${card.text}\n${card.url}`
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`
  const payload = { title: card.title, text, files: card.files }
  if (typeof navigator.share === 'function' && navigator.canShare?.(payload)) {
    try {
      await navigator.share(payload)
      return 'shared'
    }
    catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError')
        return 'cancelled'
      if (error instanceof DOMException && error.name === 'NotAllowedError')
        return 'ready'
      window.location.assign(whatsappUrl)
      return 'whatsapp'
    }
  }

  window.open(whatsappUrl, '_blank', 'noopener,noreferrer')
  return 'whatsapp'
}

export function saveBirdCard(card: Awaited<ReturnType<typeof prepareBirdCard>>) {
  const [file] = card.files
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
