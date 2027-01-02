import imageSourcesConfig from '../config/imageSources.json'
import aviCommonsData from '../data/avicommons-lean.json'
import { resolveImageSource } from '../utils/assetUrls'

export type AviCommonsSize = 160 | 240 | 320 | 480 | 900

export interface AviCommonsEntry {
  code: string
  key: string
  by: string
  license: string
}

export interface AviCommonsAttribution {
  by: string
  license: string
}

const AVICOMMONS_ORIGIN = imageSourcesConfig.sources.avicommons.photosBaseUrl.replace(/\/+$/, '')
const AVICOMMONS_PATH_RE = /^\/[a-z0-9]+-[a-z0-9]+-(?:160|240|320|480|900)\.jpg$/i
const LEAN_INDEX: Record<string, string[]> = aviCommonsData

export function isAviCommonsMode(): boolean {
  return resolveImageSource(import.meta.env) === 'avicommons'
}

export function isAviCommonsUrl(src?: string | null): boolean {
  if (!src)
    return false
  try {
    const parsed = new URL(src)
    return parsed.origin === AVICOMMONS_ORIGIN
      && !parsed.username && !parsed.password && !parsed.search && !parsed.hash
      && AVICOMMONS_PATH_RE.test(parsed.pathname)
  }
  catch {
    return false
  }
}

export function getAviCommonsEntry(serialNumber?: number | null): AviCommonsEntry | null {
  if (!serialNumber || !Number.isInteger(serialNumber) || serialNumber < 1)
    return null
  const tuple = LEAN_INDEX[String(serialNumber)]
  if (!tuple || tuple.length < 4)
    return null
  const [code, key, by, license] = tuple
  if (!code || !key)
    return null
  return { code, key, by, license }
}

export function getAviCommonsImageUrl(serialNumber?: number | null, size: AviCommonsSize = 480): string {
  const entry = getAviCommonsEntry(serialNumber)
  return entry ? `${AVICOMMONS_ORIGIN}/${entry.code}-${entry.key}-${size}.jpg` : ''
}

export function formatAviCommonsLicense(rawLicense?: string | null): string {
  const trimmed = rawLicense?.trim()
  if (!trimmed)
    return ''
  if (/^cc0\b/i.test(trimmed))
    return trimmed.replace(/^cc0/i, 'CC0')
  return trimmed
    .replace(/^cc-by-nc-sa\b/i, 'CC BY-NC-SA')
    .replace(/^cc-by-nc\b/i, 'CC BY-NC')
    .replace(/^cc-by-sa\b/i, 'CC BY-SA')
    .replace(/^cc-by\b/i, 'CC BY')
    .replace(/^cc\b/i, 'CC')
}

export function getAviCommonsAttribution(serialNumber?: number | null): AviCommonsAttribution | null {
  const entry = getAviCommonsEntry(serialNumber)
  if (!entry)
    return null
  const by = entry.by.trim()
  const license = formatAviCommonsLicense(entry.license)
  if (!by && !license)
    return null
  return { by, license }
}
