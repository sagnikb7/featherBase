import { birdImageProxyUrl } from './birdImageUrl'
import { formatBirdSize, formatBirdWeight, formatBirdWingspan, formatSerial } from './format'
import { getRarity } from './rarity'
import type { Bird } from '~/types/common'

const APP_URL = 'featherbase.netlify.app'
const WIDTH = 630
const HEIGHT = 880
const SCALE = 2
const GUTTER = 28
const CONTENT_WIDTH = WIDTH - GUTTER * 2
const PHOTO_TOP = 98
const PHOTO_HEIGHT = 432
const PHOTO_RADIUS = 16
const NAME_BASELINE = 588
const STATS_TOP = 696
const STATS_HEIGHT = 76
const FOOTER_TOP = 808

const NAME_FONT = '600 44px Newsreader, Georgia, serif'
const SCIENTIFIC_NAME_FONT = 'italic 400 22px Newsreader, Georgia, serif'
const STAT_LABEL_FONT = '600 11px Manrope, sans-serif'
const STAT_VALUE_FONT = '500 16px "DM Mono", monospace'
const SERIAL_FONT = '600 18px "DM Mono", monospace'
const BADGE_FONT = '600 13px Manrope, sans-serif'
const FOOTER_LINK_FONT = '500 13px "DM Mono", monospace'

// Theme-independent collector palette — always identical in Light, Dark, and Midnight.
const PALETTE = {
  paperTop: '#faf8f2',
  paperBottom: '#efece1',
  forest: '#12392d',
  ink: '#13221b',
  muted: '#42564c',
  faint: '#5f7368',
  accent: '#17503d',
  divider: '#d5dcd2',
  inset: '#fffefa',
  statBg: '#f1eee4',
  photoFallbackTop: '#243c32',
  photoFallbackBottom: '#162720',
}

interface RarityTheme {
  frame: string
  innerFrame: string | null
  badgeBg: string
  badgeBorder: string
  badgeInk: string
  cornerTicks: boolean
}

function getRarityTheme(level?: number): RarityTheme {
  switch (level) {
    case 5:
      return {
        frame: '#6b4f8a',
        innerFrame: '#c49d45',
        badgeBg: '#f1eaf7',
        badgeBorder: '#a98fc4',
        badgeInk: '#4d3269',
        cornerTicks: true,
      }
    case 4:
      return {
        frame: '#a86e24',
        innerFrame: '#d9b578',
        badgeBg: '#f9f0e1',
        badgeBorder: '#cfa062',
        badgeInk: '#784812',
        cornerTicks: true,
      }
    case 3:
      return {
        frame: '#266d60',
        innerFrame: null,
        badgeBg: '#e4f1ee',
        badgeBorder: '#8dbbb2',
        badgeInk: '#175045',
        cornerTicks: false,
      }
    default:
      return {
        frame: '#cfd8cc',
        innerFrame: null,
        badgeBg: '#e7ede6',
        badgeBorder: '#c2cfc0',
        badgeInk: '#12392d',
        cornerTicks: false,
      }
  }
}

const IUCN_COLORS: Record<string, string> = {
  LC: '#2f7d4b',
  NT: '#9b7b1f',
  VU: '#b8681f',
  EN: '#b8422b',
  CR: '#9a1f28',
  EW: '#5e3c6b',
  EX: '#3f3f46',
  DD: '#64748b',
  NE: '#64748b',
}

function loadImg(src: string, timeoutMs = 4000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs)
    img.onload = () => {
      clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      clearTimeout(timer)
      reject(new Error('fail'))
    }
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

function drawFrame(ctx: CanvasRenderingContext2D, theme: RarityTheme) {
  // Warm archival paper stock gradient
  const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT)
  bg.addColorStop(0, PALETTE.paperTop)
  bg.addColorStop(1, PALETTE.paperBottom)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  // Outer specimen frame
  ctx.strokeStyle = theme.frame
  ctx.lineWidth = theme.innerFrame ? 2.5 : 1.5
  ctx.beginPath()
  ctx.roundRect(10, 10, WIDTH - 20, HEIGHT - 20, 18)
  ctx.stroke()

  // Rare / Very Rare inner hairline
  if (theme.innerFrame) {
    ctx.strokeStyle = theme.innerFrame
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(16, 16, WIDTH - 32, HEIGHT - 32, 13)
    ctx.stroke()
  }

  // Subtle botanical corner ticks for Rare / Very Rare collector cards
  if (theme.cornerTicks) {
    ctx.strokeStyle = theme.frame
    ctx.lineWidth = 2
    const len = 14
    const o = 21
    for (const [x, y, dx, dy] of [
      [o, o, 1, 1],
      [WIDTH - o, o, -1, 1],
      [o, HEIGHT - o, 1, -1],
      [WIDTH - o, HEIGHT - o, -1, -1],
    ]) {
      ctx.beginPath()
      ctx.moveTo(x + dx * len, y)
      ctx.lineTo(x, y)
      ctx.lineTo(x, y + dy * len)
      ctx.stroke()
    }
  }
}

async function resolvePhoto(imageUrl: string): Promise<HTMLImageElement | null> {
  if (!imageUrl)
    return null
  const paths = [imageUrl, birdImageProxyUrl(imageUrl)].filter(Boolean)
  for (const path of paths) {
    try {
      return await loadImg(path)
    }
    catch { /* Try the image proxy before falling back to placeholder. */ }
  }
  return null
}

async function resolveLogo(): Promise<HTMLImageElement | null> {
  try {
    return await loadImg('/featherbase-mark.png')
  }
  catch {
    return null
  }
}

function drawPhoto(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, theme: RarityTheme) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(GUTTER, PHOTO_TOP, CONTENT_WIDTH, PHOTO_HEIGHT, PHOTO_RADIUS)
  ctx.clip()

  const fallbackGrad = ctx.createLinearGradient(0, PHOTO_TOP, 0, PHOTO_TOP + PHOTO_HEIGHT)
  fallbackGrad.addColorStop(0, PALETTE.photoFallbackTop)
  fallbackGrad.addColorStop(1, PALETTE.photoFallbackBottom)
  ctx.fillStyle = fallbackGrad
  ctx.fillRect(GUTTER, PHOTO_TOP, CONTENT_WIDTH, PHOTO_HEIGHT)

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const srcRatio = img.naturalWidth / img.naturalHeight
    const dstRatio = CONTENT_WIDTH / PHOTO_HEIGHT
    let sx = 0
    let sy = 0
    let sw = img.naturalWidth
    let sh = img.naturalHeight

    // Edge-to-edge cover crop with gentle upward bias so heads/beaks stay framed.
    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio
      sx = (img.naturalWidth - sw) / 2
    }
    else {
      sh = img.naturalWidth / dstRatio
      sy = (img.naturalHeight - sh) * 0.35
    }

    ctx.drawImage(img, sx, sy, sw, sh, GUTTER, PHOTO_TOP, CONTENT_WIDTH, PHOTO_HEIGHT)
  }
  else {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '500 18px Manrope, sans-serif'
    ctx.fillStyle = PALETTE.inset
    ctx.fillText('No photo available', WIDTH / 2, PHOTO_TOP + PHOTO_HEIGHT / 2)
  }

  ctx.restore()

  // Crisp subtle edge around photo plate
  ctx.strokeStyle = theme.badgeBorder
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(GUTTER, PHOTO_TOP, CONTENT_WIDTH, PHOTO_HEIGHT, PHOTO_RADIUS)
  ctx.stroke()
}

function drawMasthead(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null, bird: Bird, botd: boolean, theme: RarityTheme) {
  const logoSize = 36
  const logoY = 34
  let textX = GUTTER

  if (logo) {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(GUTTER, logoY, logoSize, logoSize, 9)
    ctx.clip()
    ctx.drawImage(logo, GUTTER, logoY, logoSize, logoSize)
    ctx.restore()
    textX = GUTTER + logoSize + 12
  }

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = PALETTE.forest
  ctx.font = '600 26px Newsreader, Georgia, serif'
  ctx.fillText('FeatherBase', textX, 53)

  ctx.fillStyle = PALETTE.faint
  ctx.font = '500 11px Manrope, sans-serif'
  ctx.fillText('BIRDS OF INDIA', textX + 1, 69)

  // High-contrast serial specimen badge on top-right
  const serial = formatSerial(bird.serialNumber)
  ctx.font = SERIAL_FONT
  const serialW = ctx.measureText(serial).width
  const pillW = serialW + 24
  const pillH = 34
  const pillX = WIDTH - GUTTER - pillW
  const pillY = 35

  ctx.fillStyle = theme.badgeBg
  ctx.beginPath()
  ctx.roundRect(pillX, pillY, pillW, pillH, 9)
  ctx.fill()
  ctx.strokeStyle = theme.badgeBorder
  ctx.lineWidth = 1.25
  ctx.stroke()

  ctx.fillStyle = theme.badgeInk
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(serial, pillX + pillW / 2, pillY + pillH / 2 + 1)

  if (botd) {
    ctx.font = '600 11px Manrope, sans-serif'
    const label = 'BIRD OF THE DAY'
    const labelW = ctx.measureText(label).width + 18
    const labelX = pillX - labelW - 10
    ctx.fillStyle = PALETTE.forest
    ctx.beginPath()
    ctx.roundRect(labelX, pillY + 4, labelW, 26, 13)
    ctx.fill()
    ctx.fillStyle = PALETTE.inset
    ctx.fillText(label, labelX + labelW / 2, pillY + 18)
  }

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  rule(ctx, 82)
}

function drawIdentity(ctx: CanvasRenderingContext2D, bird: Bird) {
  ctx.font = NAME_FONT
  ctx.fillStyle = PALETTE.ink
  const name = twoLines(ctx, bird.name, CONTENT_WIDTH)
  name.forEach((line, index) => ctx.fillText(line, GUTTER, NAME_BASELINE + index * 44))

  const lastNameBaseline = NAME_BASELINE + (name.length - 1) * 44
  ctx.font = SCIENTIFIC_NAME_FONT
  ctx.fillStyle = PALETTE.muted
  ctx.fillText(ellipsis(ctx, bird.scientificName, CONTENT_WIDTH), GUTTER, lastNameBaseline + 32)
}

function buildStats(bird: Bird): Array<{ label: string, value: string, dotColor?: string }> {
  const stats: Array<{ label: string, value: string, dotColor?: string }> = []

  const size = formatBirdSize(bird.size, bird.lengthCm, bird.sizeRange)
  if (size.label || size.length) {
    const val = [size.label, size.length].filter(Boolean).join(' · ')
    stats.push({ label: 'SIZE', value: val })
  }

  const weight = formatBirdWeight(bird.weightG)
  const wingspan = formatBirdWingspan(bird.wingspanCm)
  if (wingspan) {
    stats.push({ label: 'WINGSPAN', value: wingspan })
  }
  else if (weight) {
    stats.push({ label: 'WEIGHT', value: weight })
  }

  if (bird.iucnStatus) {
    stats.push({
      label: 'IUCN',
      value: bird.iucnStatus,
      dotColor: IUCN_COLORS[bird.iucnStatus] ?? PALETTE.faint,
    })
  }
  else if (bird.commonGroup) {
    stats.push({ label: 'GROUP', value: bird.commonGroup })
  }

  return stats.slice(0, 3)
}

function drawStatsStrip(ctx: CanvasRenderingContext2D, bird: Bird, theme: RarityTheme) {
  const stats = buildStats(bird)
  if (!stats.length)
    return

  ctx.fillStyle = PALETTE.statBg
  ctx.beginPath()
  ctx.roundRect(GUTTER, STATS_TOP, CONTENT_WIDTH, STATS_HEIGHT, 12)
  ctx.fill()
  ctx.strokeStyle = theme.badgeBorder
  ctx.lineWidth = 1
  ctx.stroke()

  const colW = CONTENT_WIDTH / stats.length
  stats.forEach((stat, index) => {
    const x = GUTTER + index * colW
    if (index > 0) {
      ctx.fillStyle = PALETTE.divider
      ctx.fillRect(x, STATS_TOP + 16, 1, STATS_HEIGHT - 32)
    }

    const padX = x + 16
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = STAT_LABEL_FONT
    ctx.fillStyle = PALETTE.faint
    ctx.fillText(stat.label, padX, STATS_TOP + 29)

    let valX = padX
    if (stat.dotColor) {
      ctx.fillStyle = stat.dotColor
      ctx.beginPath()
      ctx.arc(padX + 4, STATS_TOP + 51, 4, 0, Math.PI * 2)
      ctx.fill()
      valX = padX + 14
    }

    ctx.font = STAT_VALUE_FONT
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(ellipsis(ctx, stat.value, colW - (valX - x) - 14), valX, STATS_TOP + 56)
  })
}

function drawFooter(ctx: CanvasRenderingContext2D, bird: Bird, theme: RarityTheme) {
  rule(ctx, FOOTER_TOP)
  const rarity = getRarity(bird.rarity)
  ctx.font = BADGE_FONT
  const labelW = ctx.measureText(rarity.label).width
  const pillW = labelW + 34
  const pillY = 825
  const pillH = 30

  ctx.fillStyle = theme.badgeBg
  ctx.beginPath()
  ctx.roundRect(GUTTER, pillY, pillW, pillH, 15)
  ctx.fill()
  ctx.strokeStyle = theme.badgeBorder
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = rarity.color
  ctx.beginPath()
  ctx.arc(GUTTER + 13, pillY + pillH / 2, 4, 0, Math.PI * 2)
  ctx.fill()

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = theme.badgeInk
  ctx.fillText(rarity.label, GUTTER + 23, pillY + pillH / 2 + 1)

  ctx.textAlign = 'right'
  ctx.font = FOOTER_LINK_FONT
  ctx.fillStyle = PALETTE.accent
  ctx.fillText(`${APP_URL}/bird/${bird.serialNumber}`, WIDTH - GUTTER, pillY + pillH / 2 + 1)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
}

export async function generateCard(bird: Bird, imageUrl: string, botd = false): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = HEIGHT * SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx)
    throw new Error('Could not start the bird card renderer')

  ctx.scale(SCALE, SCALE)
  const theme = getRarityTheme(bird.rarity)

  const fonts = [NAME_FONT, SCIENTIFIC_NAME_FONT, STAT_LABEL_FONT, STAT_VALUE_FONT, SERIAL_FONT, BADGE_FONT, FOOTER_LINK_FONT]
  const [photoImg, logoImg] = await Promise.all([
    resolvePhoto(imageUrl),
    resolveLogo(),
    Promise.allSettled(fonts.map(font => document.fonts?.load(font))),
  ])

  drawFrame(ctx, theme)
  drawPhoto(ctx, photoImg, theme)
  drawMasthead(ctx, logoImg, bird, botd, theme)
  drawIdentity(ctx, bird)
  drawStatsStrip(ctx, bird, theme)
  drawFooter(ctx, bird, theme)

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

export type PreparedBirdCard = Awaited<ReturnType<typeof prepareBirdCard>>

export function birdCardCaption(card: PreparedBirdCard) {
  return `${card.text}\n${card.url}`
}

export async function sharePreparedBirdCard(card: PreparedBirdCard) {
  if (typeof navigator.share !== 'function' || !navigator.canShare?.({ files: card.files }))
    return 'manual'
  if (navigator.userActivation?.isActive === false)
    return 'ready'

  try {
    await navigator.share({ title: card.title, text: birdCardCaption(card), files: card.files })
    return 'shared'
  }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      return 'cancelled'
    return 'manual'
  }
}

export function saveBirdCard(card: PreparedBirdCard) {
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
