import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatAviCommonsLicense, getAviCommonsAttribution, getAviCommonsImageUrl } from '../src/composables/avicommons'
import { birdImageUrl, birdThumbUrl, birdThumbnailPhotoUrl } from '../src/composables/birdImageUrl'

const photo = { file: 'osprey.jpg', tags: [] }

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('bird photo URL', () => {
  it('uses GitHub Pages CDN photos and thumbs when VITE_IMAGE_SOURCE=github', () => {
    vi.stubEnv('VITE_IMAGE_SOURCE', 'github')
    expect(birdImageUrl(photo)).toBe('https://sagnikb7.github.io/featherbase-images/assets/images/optimised_birds/osprey.jpg')
    expect(birdImageUrl({ ...photo, file: null })).toBe('')
    expect(birdThumbUrl(197)).toBe('https://sagnikb7.github.io/featherbase-images/assets/images/thumbs/197.webp')
  })

  it('uses local birdImages photos and thumbs when VITE_IMAGE_SOURCE=local', () => {
    vi.stubEnv('VITE_IMAGE_SOURCE', 'local')
    expect(birdImageUrl(photo)).toBe('/images/birds/osprey.jpg')
    expect(birdImageUrl({ ...photo, file: null })).toBe('')
    expect(birdThumbUrl(197)).toBe('/images/thumbs/197.webp')
    expect(birdThumbUrl(1)).toBe('/images/thumbs/1.webp')
    expect(birdThumbUrl(0)).toBe('')
    expect(birdThumbUrl(-5)).toBe('')
  })

  it('uses AviCommons 480 for details/features and 160 for thumbnails with no CDN fallback', () => {
    vi.stubEnv('VITE_IMAGE_SOURCE', 'avicommons')
    expect(birdImageUrl(photo, 1)).toBe('https://static.avicommons.org/fuwduc-339539195-480.jpg')
    expect(birdThumbnailPhotoUrl({ file: 'osprey.jpg' }, 1)).toBe('https://static.avicommons.org/fuwduc-339539195-480.jpg')
    expect(birdThumbUrl(1)).toBe('https://static.avicommons.org/fuwduc-339539195-160.jpg')
    // #33 Pink-headed Duck is absent from AviCommons 2026.json — must return '' instead of github.io
    expect(birdImageUrl(photo, 33)).toBe('')
    expect(birdThumbnailPhotoUrl({ file: 'osprey.jpg' }, 33)).toBe('')
    expect(birdThumbUrl(33)).toBe('')
    // #248 Lesser Sand Plover uses the explicit lessap2 override
    expect(getAviCommonsImageUrl(248, 480)).toMatch(/^https:\/\/static\.avicommons\.org\/lessap2-\d+-480\.jpg$/)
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
