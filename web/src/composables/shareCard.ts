import { isAviCommonsUrl } from './avicommons'
import { formatSerial } from './format'
import { getIucnStatusLabel } from './iucn'
import { getRarity } from './rarity'
import type { Bird } from '~/types/common'

const APP_URL = 'featherbase.netlify.app'
const WIDTH = 630
const HEIGHT = 880
const SCALE = 2
const FRAME_INSET = 14
const GUTTER = 28
const CONTENT_WIDTH = WIDTH - GUTTER * 2
const PHOTO_TOP = 98
const PHOTO_HEIGHT = 432
const PHOTO_RADIUS = 16
const NAME_BASELINE = 588
const STATS_TOP = 696
const STATS_HEIGHT = 76

const NAME_FONT = '600 44px Newsreader, Georgia, serif'
const SCIENTIFIC_NAME_FONT = 'italic 400 22px Newsreader, Georgia, serif'
const STAT_LABEL_FONT = '600 11px Manrope, sans-serif'
const STAT_PLACE_FONT = '600 15.5px Manrope, sans-serif'
const STAT_VALUE_FONT = '500 15px "DM Mono", monospace'
const STAT_SUB_FONT = '500 14px Manrope, sans-serif'
const SERIAL_FONT = '500 17px "DM Mono", monospace'
const BADGE_FONT = '600 13px Manrope, sans-serif'
const FOOTER_LINK_FONT = '500 13px "DM Mono", monospace'

const NON_PLACE_RE = /^(?:historical records|no recent records|no confirmed records|extirpated|extinct|unknown)\b/i

// Theme-independent collector palette — always identical in Light, Dark, and Midnight.
const PALETTE = {
  paperTop: '#faf8f2',
  paperBottom: '#efece1',
  botdPaperTop: '#fdf7e7',
  botdPaperBottom: '#f2e6cb',
  botdGoldSheen: '#c89634',
  botdGoldDot: '#eab955',
  botdBronzeInk: '#7a5215',
  botdDivider: '#dfd2b5',
  forest: '#12392d',
  ink: '#13221b',
  muted: '#42564c',
  faint: '#5f7368',
  accent: '#17503d',
  divider: '#d5dcd2',
  inset: '#fffefa',
  photoFallbackTop: '#243c32',
  photoFallbackBottom: '#162720',
}

interface RarityTheme {
  frameTop: string
  frameBottom: string
  badgeBg: string
  badgeInk: string
}

function getRarityTheme(level?: number): RarityTheme {
  switch (level) {
    case 5:
      return {
        frameTop: '#6b4f8a',
        frameBottom: '#51386d',
        badgeBg: '#eae1f4',
        badgeInk: '#472c64',
      }
    case 4:
      return {
        frameTop: '#a86e24',
        frameBottom: '#825115',
        badgeBg: '#f2e3ca',
        badgeInk: '#6f4110',
      }
    case 3:
      return {
        frameTop: '#266d60',
        frameBottom: '#1a5147',
        badgeBg: '#dbeee9',
        badgeInk: '#154a40',
      }
    case 2:
      return {
        frameTop: '#2e6376',
        frameBottom: '#214b5a',
        badgeBg: '#dceaf0',
        badgeInk: '#1d4655',
      }
    default:
      return {
        frameTop: '#3e6145',
        frameBottom: '#2c4832',
        badgeBg: '#e1eadf',
        badgeInk: '#12392d',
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

function rule(ctx: CanvasRenderingContext2D, y: number, botd = false) {
  ctx.fillStyle = botd ? PALETTE.botdDivider : PALETTE.divider
  ctx.fillRect(GUTTER, y, CONTENT_WIDTH, 1)
}

function drawFrame(ctx: CanvasRenderingContext2D, theme: RarityTheme, botd: boolean) {
  // Full-bleed solid collector border colored by rarity tier (with sunlit gold top-left gleam on BOTD)
  const frameGrad = botd
    ? ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
    : ctx.createLinearGradient(0, 0, 0, HEIGHT)
  if (botd) {
    frameGrad.addColorStop(0, PALETTE.botdGoldSheen)
    frameGrad.addColorStop(0.36, theme.frameTop)
    frameGrad.addColorStop(1, theme.frameBottom)
  }
  else {
    frameGrad.addColorStop(0, theme.frameTop)
    frameGrad.addColorStop(1, theme.frameBottom)
  }
  ctx.fillStyle = frameGrad
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  // Archival paper interior plate (warm gilded parchment on BOTD)
  const paperW = WIDTH - FRAME_INSET * 2
  const paperH = HEIGHT - FRAME_INSET * 2
  const bg = ctx.createLinearGradient(0, FRAME_INSET, 0, HEIGHT - FRAME_INSET)
  bg.addColorStop(0, botd ? PALETTE.botdPaperTop : PALETTE.paperTop)
  bg.addColorStop(1, botd ? PALETTE.botdPaperBottom : PALETTE.paperBottom)
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(FRAME_INSET, FRAME_INSET, paperW, paperH, 18)
  ctx.fill()
}

async function resolvePhoto(imageUrl: string): Promise<HTMLImageElement | null> {
  if (!imageUrl)
    return null
  // static.avicommons.org omits Access-Control-Allow-Origin, so canvas exports fall back to the same-origin proxy.
  const candidates = isAviCommonsUrl(imageUrl)
    ? [`/v1.0/birds/image-proxy?url=${encodeURIComponent(imageUrl)}`, imageUrl]
    : [imageUrl]
  for (const src of candidates) {
    try {
      return await loadImg(src)
    }
    catch { /* Try next candidate before falling back to placeholder. */ }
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

function drawPhoto(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null) {
  ctx.save()
  ctx.shadowColor = 'rgba(19, 34, 27, 0.11)'
  ctx.shadowBlur = 20
  ctx.shadowOffsetY = 6
  ctx.fillStyle = PALETTE.inset
  ctx.beginPath()
  ctx.roundRect(GUTTER, PHOTO_TOP, CONTENT_WIDTH, PHOTO_HEIGHT, PHOTO_RADIUS)
  ctx.fill()
  ctx.restore()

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
}

function drawMasthead(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  bird: Bird,
  botd: boolean,
  theme: RarityTheme,
) {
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

  ctx.fillStyle = botd ? PALETTE.botdBronzeInk : PALETTE.faint
  ctx.font = botd ? '600 10.5px Manrope, sans-serif' : '500 11px Manrope, sans-serif'
  ctx.fillText(botd ? 'BIRDS OF INDIA · DAILY EDITION' : 'BIRDS OF INDIA', textX + 1, 69)

  const serial = formatSerial(bird.serialNumber)
  ctx.font = SERIAL_FONT
  if ('letterSpacing' in ctx)
    ctx.letterSpacing = '0.5px'
  const serialW = ctx.measureText(serial).width
  const pillW = Math.max(66, Math.round(serialW + 24))
  const pillH = 30
  const pillX = WIDTH - GUTTER - pillW
  const pillY = 37

  ctx.fillStyle = theme.badgeBg
  ctx.beginPath()
  ctx.roundRect(pillX, pillY, pillW, pillH, 8)
  ctx.fill()

  ctx.fillStyle = theme.badgeInk
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(serial, pillX + pillW / 2, pillY + pillH / 2 + 0.5)
  if ('letterSpacing' in ctx)
    ctx.letterSpacing = '0px'

  if (botd) {
    ctx.font = '600 11px Manrope, sans-serif'
    const label = 'BIRD OF THE DAY'
    const textW = ctx.measureText(label).width
    const labelW = Math.round(textW + 32)
    const labelX = pillX - labelW - 8
    ctx.fillStyle = PALETTE.forest
    ctx.beginPath()
    ctx.roundRect(labelX, pillY, labelW, pillH, 8)
    ctx.fill()

    ctx.fillStyle = PALETTE.botdGoldDot
    ctx.beginPath()
    ctx.arc(labelX + 12, pillY + pillH / 2, 3.75, 0, Math.PI * 2)
    ctx.fill()

    ctx.textAlign = 'left'
    ctx.fillStyle = PALETTE.inset
    ctx.fillText(label, labelX + 21, pillY + pillH / 2 + 0.5)
  }

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  rule(ctx, 82, botd)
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

function resolvePrimarySightingPlace(bird: Bird): { label: string, value: string } | null {
  const rawList = Array.isArray(bird.bestSeenAt)
    ? bird.bestSeenAt
    : typeof bird.bestSeenAt === 'string'
      ? bird.bestSeenAt.split(',')
      : []

  const places = rawList.map(item => item.trim()).filter(Boolean)
  const geographic = places.find(item => !NON_PLACE_RE.test(item))
  if (geographic)
    return { label: 'BEST SEEN AT', value: geographic }
  if (places[0])
    return { label: 'INDIAN RECORD', value: places[0] }
  if (bird.commonGroup?.trim())
    return { label: 'GROUP', value: bird.commonGroup.trim() }
  return null
}

function formatIucnCardText(status: string): { code: string, detail: string } {
  const code = status.trim().toUpperCase()
  const full = getIucnStatusLabel(code)
  if (code === 'CR')
    return { code, detail: 'Crit. Endangered' }
  return { code, detail: full }
}

function drawStatsStrip(ctx: CanvasRenderingContext2D, bird: Bird, botd = false) {
  const placeStat = resolvePrimarySightingPlace(bird)
  const hasIucn = Boolean(bird.iucnStatus?.trim())
  if (!placeStat && !hasIucn)
    return

  rule(ctx, STATS_TOP, botd)
  rule(ctx, STATS_TOP + STATS_HEIGHT, botd)

  const splitX = placeStat && hasIucn ? GUTTER + Math.round(CONTENT_WIDTH * 0.68) : WIDTH - GUTTER

  if (placeStat) {
    const maxW = splitX - GUTTER - (hasIucn ? 16 : 0)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = STAT_LABEL_FONT
    ctx.fillStyle = PALETTE.faint
    ctx.fillText(placeStat.label, GUTTER, STATS_TOP + 28)

    ctx.font = STAT_PLACE_FONT
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(ellipsis(ctx, placeStat.value, maxW), GUTTER, STATS_TOP + 55)
  }

  if (hasIucn) {
    const iucnX = placeStat ? splitX + 20 : GUTTER
    const maxW = WIDTH - GUTTER - iucnX
    if (placeStat) {
      ctx.fillStyle = botd ? PALETTE.botdDivider : PALETTE.divider
      ctx.fillRect(splitX, STATS_TOP + 18, 1, STATS_HEIGHT - 36)
    }

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = STAT_LABEL_FONT
    ctx.fillStyle = PALETTE.faint
    ctx.fillText('IUCN', iucnX, STATS_TOP + 28)

    const { code, detail } = formatIucnCardText(bird.iucnStatus)
    ctx.fillStyle = IUCN_COLORS[code] ?? PALETTE.faint
    ctx.beginPath()
    ctx.arc(iucnX + 4, STATS_TOP + 50, 4, 0, Math.PI * 2)
    ctx.fill()

    const codeX = iucnX + 14
    ctx.font = STAT_VALUE_FONT
    ctx.fillStyle = PALETTE.ink
    ctx.fillText(code, codeX, STATS_TOP + 55)

    if (detail) {
      const codeW = ctx.measureText(code).width
      const detailX = codeX + codeW + 6
      const remaining = maxW - (detailX - iucnX)
      const detailLabel = `· ${detail}`
      ctx.font = STAT_SUB_FONT
      if (remaining > 24 && ctx.measureText(detailLabel).width <= remaining) {
        ctx.fillStyle = PALETTE.muted
        ctx.fillText(detailLabel, detailX, STATS_TOP + 55)
      }
    }
  }
}

function drawFooter(ctx: CanvasRenderingContext2D, bird: Bird, theme: RarityTheme) {
  const rarity = getRarity(bird.rarity)
  ctx.font = BADGE_FONT
  const labelW = ctx.measureText(rarity.label).width
  const pillW = labelW + 34
  const pillY = 822
  const pillH = 30

  ctx.fillStyle = theme.badgeBg
  ctx.beginPath()
  ctx.roundRect(GUTTER, pillY, pillW, pillH, 15)
  ctx.fill()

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

  const fonts = [
    NAME_FONT,
    SCIENTIFIC_NAME_FONT,
    STAT_LABEL_FONT,
    STAT_PLACE_FONT,
    STAT_VALUE_FONT,
    STAT_SUB_FONT,
    SERIAL_FONT,
    BADGE_FONT,
    FOOTER_LINK_FONT,
  ]
  const [photoImg, logoImg] = await Promise.all([
    resolvePhoto(imageUrl),
    resolveLogo(),
    Promise.allSettled(fonts.map(font => document.fonts?.load(font))),
  ])

  drawFrame(ctx, theme, botd)
  drawPhoto(ctx, photoImg)
  drawMasthead(ctx, logoImg, bird, botd, theme)
  drawIdentity(ctx, bird)
  drawStatsStrip(ctx, bird, botd)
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
