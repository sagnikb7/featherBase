import { afterEach, describe, expect, it, vi } from 'vitest'
import { birdImageUrl } from '../src/composables/birdImageUrl'

const photo = { file: 'osprey.jpg', cdn: 'https://example.com/osprey.jpg', tags: [] }

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('bird photo URL', () => {
  it('uses the catalog CDN URL in online mode', () => {
    vi.stubEnv('VITE_IMG_DELIVERY_MODE', 'online')
    expect(birdImageUrl(photo)).toBe(photo.cdn)
    expect(birdImageUrl({ ...photo, cdn: null })).toBe('')
  })

  it('uses a local image file in offline mode and handles a missing file', () => {
    vi.stubEnv('VITE_IMG_DELIVERY_MODE', 'offline')
    expect(birdImageUrl(photo)).toBe('/images/birds/osprey.jpg')
    expect(birdImageUrl({ ...photo, file: null })).toBe('')
  })
})
