import { afterEach, describe, expect, it, vi } from 'vitest'
import { birdImageUrl, birdThumbUrl } from '../src/composables/birdImageUrl'

const photo = { file: 'osprey.jpg', tags: [] }

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('bird photo URL', () => {
  it('uses the published photo in online mode', () => {
    vi.stubEnv('VITE_IMG_DELIVERY_MODE', 'online')
    expect(birdImageUrl(photo)).toBe('https://sagnikb7.github.io/featherbase-images/assets/images/optimised_birds/osprey.jpg')
    expect(birdImageUrl({ ...photo, file: null })).toBe('')
  })

  it('uses a local image file in offline mode and handles a missing file', () => {
    vi.stubEnv('VITE_IMG_DELIVERY_MODE', 'offline')
    expect(birdImageUrl(photo)).toBe('/images/birds/osprey.jpg')
    expect(birdImageUrl({ ...photo, file: null })).toBe('')
  })

  it('builds a same-origin WebP thumbnail URL for valid serial numbers', () => {
    expect(birdThumbUrl(197)).toBe('/images/thumbs/197.webp')
    expect(birdThumbUrl(1)).toBe('/images/thumbs/1.webp')
    expect(birdThumbUrl(0)).toBe('')
    expect(birdThumbUrl(-5)).toBe('')
  })
})
