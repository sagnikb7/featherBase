import { baseUrl } from './apiBase'
import type { BirdThumbnail, Image } from '~/types/common'

const CATALOG_CDN_PREFIX = 'https://sagnikb7.github.io/featherbase-images/assets/images/optimised_birds/'

export function birdImageUrl(image: Image): string {
  if (import.meta.env.VITE_IMG_DELIVERY_MODE === 'offline')
    return image.file ? `/images/birds/${image.file}` : ''

  return image.cdn ?? ''
}

export function birdThumbUrl(serialNumber: number): string {
  return serialNumber > 0 ? `/images/thumbs/${serialNumber}.webp` : ''
}

export function birdThumbnailPhotoUrl(thumb?: BirdThumbnail | null): string {
  if (!thumb)
    return ''
  return birdImageUrl({ file: thumb.file, cdn: thumb.cdn, tags: [] })
}

export function birdImageProxyUrl(src?: string | null): string {
  if (!src || !src.startsWith(CATALOG_CDN_PREFIX))
    return ''

  const filename = src.slice(CATALOG_CDN_PREFIX.length)
  if (!filename || filename.includes('/') || filename.includes('?') || filename.includes('#'))
    return ''

  return `${baseUrl}/v1.0/birds/image-proxy?url=${encodeURIComponent(src)}`
}
