import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatAviCommonsLicense, getAviCommonsAttribution, getAviCommonsImageUrl } from '../src/composables/avicommons'
import { birdImageProxyUrl, birdImageUrl, birdThumbUrl, birdThumbnailPhotoUrl } from '../src/composables/birdImageUrl'

const photo = { file: 'osprey.jpg', cdn: 'https://example.com/osprey.jpg', tags: [] }
const catalogCdn = 'https://sagnikb7.github.io/featherbase-images/assets/images/optimised_birds/Gygis_candida-adult-1798676078964-1045.jpg'
const aviCommonsSample = 'https://static.avicommons.org/fuwduc-339539195-480.jpg'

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

  it('uses AviCommons 480 for details/features and 160 for thumbnails with no CDN fallback', () => {
    vi.stubEnv('VITE_IMG_DELIVERY_MODE', 'avicommons')
    expect(birdImageUrl(photo, 1)).toBe('https://static.avicommons.org/fuwduc-339539195-480.jpg')
    expect(birdThumbnailPhotoUrl({ file: 'osprey.jpg', cdn: catalogCdn }, 1)).toBe('https://static.avicommons.org/fuwduc-339539195-480.jpg')
    expect(birdThumbUrl(1)).toBe('https://static.avicommons.org/fuwduc-339539195-160.jpg')
    // #33 Pink-headed Duck is absent from AviCommons 2026.json — must return '' instead of github.io
    expect(birdImageUrl(photo, 33)).toBe('')
    expect(birdThumbnailPhotoUrl({ file: 'osprey.jpg', cdn: catalogCdn }, 33)).toBe('')
    expect(birdThumbUrl(33)).toBe('')
    // #248 Lesser Sand Plover uses the explicit lessap2 override
    expect(getAviCommonsImageUrl(248, 480)).toMatch(/^https:\/\/static\.avicommons\.org\/lessap2-\d+-480\.jpg$/)
  })

  it('builds a same-origin proxy fallback only for allowlisted CDN and AviCommons URLs', () => {
    expect(birdImageProxyUrl(catalogCdn))
      .toBe(`/v1.0/birds/image-proxy?url=${encodeURIComponent(catalogCdn)}`)
    expect(birdImageProxyUrl(aviCommonsSample))
      .toBe(`/v1.0/birds/image-proxy?url=${encodeURIComponent(aviCommonsSample)}`)
    expect(birdImageProxyUrl('https://static.avicommons.org/fuwduc-339539195-1200.jpg')).toBe('')
    expect(birdImageProxyUrl('https://example.com/osprey.jpg')).toBe('')
    expect(birdImageProxyUrl('/images/birds/osprey.jpg')).toBe('')
    expect(birdImageProxyUrl('')).toBe('')
  })

  it('builds a same-origin WebP thumbnail URL for valid serial numbers', () => {
    expect(birdThumbUrl(197)).toBe('/images/thumbs/197.webp')
    expect(birdThumbUrl(1)).toBe('/images/thumbs/1.webp')
    expect(birdThumbUrl(0)).toBe('')
    expect(birdThumbUrl(-5)).toBe('')
  })

  it('normalizes AviCommons license labels and extracts attribution metadata', () => {
    expect(formatAviCommonsLicense('cc-by-nc')).toBe('CC BY-NC')
    expect(formatAviCommonsLicense('cc0')).toBe('CC0')
    expect(formatAviCommonsLicense('cc-by-sa')).toBe('CC BY-SA')
    expect(formatAviCommonsLicense('CC BY-NC 3.0')).toBe('CC BY-NC 3.0')
    expect(getAviCommonsAttribution(1)).toEqual({ by: 'Adam Jackson', license: 'CC0' })
    expect(getAviCommonsAttribution(33)).toBeNull()
  })
})
