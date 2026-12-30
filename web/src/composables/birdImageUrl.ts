import type { Image } from '~/types/common'

export function birdImageUrl(image: Image): string {
  if (import.meta.env.VITE_IMG_DELIVERY_MODE === 'offline')
    return image.file ? `/images/birds/${image.file}` : ''

  return image.cdn ?? ''
}
