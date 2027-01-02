import { resolveAssetUrls } from '../utils/assetUrls'
import { getAviCommonsImageUrl, isAviCommonsMode } from './avicommons'
import type { BirdThumbnail, Image } from '~/types/common'

export function birdImageUrl(image: Pick<Image, 'file'>, serialNumber?: number): string {
  if (isAviCommonsMode())
    return serialNumber ? getAviCommonsImageUrl(serialNumber, 480) : ''

  return image.file ? resolveAssetUrls(import.meta.env).photos + image.file : ''
}

export function birdThumbUrl(serialNumber: number): string {
  if (isAviCommonsMode())
    return getAviCommonsImageUrl(serialNumber, 160)

  return serialNumber > 0 ? `${resolveAssetUrls(import.meta.env).thumbs}${serialNumber}.webp` : ''
}

export function birdThumbnailPhotoUrl(thumb?: BirdThumbnail | null, serialNumber?: number): string {
  if (isAviCommonsMode())
    return serialNumber ? getAviCommonsImageUrl(serialNumber, 480) : ''

  if (!thumb)
    return ''
  return birdImageUrl(thumb)
}
