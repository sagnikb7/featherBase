import { resolveAssetUrls } from '../utils/assetUrls'
import type { BirdThumbnail, Image } from '~/types/common'

export function birdImageUrl(image: Pick<Image, 'file'>): string {
  return image.file ? resolveAssetUrls(import.meta.env).photos + image.file : ''
}

export function birdThumbUrl(serialNumber: number): string {
  return serialNumber > 0 ? `/images/thumbs/${serialNumber}.webp` : ''
}

export function birdThumbnailPhotoUrl(thumb?: BirdThumbnail | null): string {
  if (!thumb)
    return ''
  return birdImageUrl(thumb)
}
