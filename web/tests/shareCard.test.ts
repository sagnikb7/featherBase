// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { birdCardCaption, generateCard, prepareBirdCard, saveBirdCard, sharePreparedBirdCard } from '../src/composables/shareCard'
import type { Bird } from '../src/types/common'

function cardData() {
  return {
    title: 'Osprey',
    text: 'FeatherBase',
    url: 'https://example.com/birds/418',
    files: [new File(['card'], 'featherbase-418.png', { type: 'image/png' })],
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('sharing a prepared bird card', () => {
  it('waits for a fresh gesture after preparation outlasts the first tap', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    const userActivation = { isActive: false }
    vi.stubGlobal('navigator', { share, canShare: () => true, userActivation })
    const card = cardData()

    expect(await sharePreparedBirdCard(card)).toBe('ready')
    expect(share).not.toHaveBeenCalled()

    userActivation.isActive = true
    expect(await sharePreparedBirdCard(card)).toBe('shared')
    expect(share).toHaveBeenCalledWith({
      title: card.title,
      text: `${card.text}\n${card.url}`,
      files: card.files,
    })
  })

  it('lets the user retry after cancelling the native share sheet', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'))
    vi.stubGlobal('navigator', { share, canShare: () => true })
    expect(await sharePreparedBirdCard(cardData())).toBe('cancelled')
  })

  it('keeps the image and caption available when file sharing is unsupported', async () => {
    const share = vi.fn()
    const canShare = vi.fn().mockReturnValue(false)
    vi.stubGlobal('navigator', { share, canShare })
    const card = cardData()

    expect(await sharePreparedBirdCard(card)).toBe('manual')
    expect(canShare).toHaveBeenCalledWith({ files: card.files })
    expect(share).not.toHaveBeenCalled()
    expect(birdCardCaption(card)).toBe(`${card.text}\n${card.url}`)
  })

  it('offers the intact card and caption if the browser rejects the native share', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('Sharing blocked', 'NotAllowedError'))
    vi.stubGlobal('navigator', { share, canShare: () => true })
    const open = vi.spyOn(window, 'open').mockReturnValue(null)

    expect(await sharePreparedBirdCard(cardData())).toBe('manual')
    expect(open).not.toHaveBeenCalled()
  })

  it('saves the PNG on a separate action', () => {
    vi.useFakeTimers()
    vi.stubGlobal('navigator', { canShare: () => false })
    const createObjectURL = vi.fn().mockReturnValue('blob:card')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    let downloadedName = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloadedName = this.download
    })
    const card = cardData()

    saveBirdCard(card)
    expect(createObjectURL).toHaveBeenCalledWith(card.files[0])
    expect(downloadedName).toBe(card.files[0].name)
    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:card')
  })
})

function mockCardCanvas() {
  const gradient = { addColorStop: vi.fn() }
  const context = {
    scale: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    arc: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    clip: vi.fn(),
    stroke: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    drawImage: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn<(text: string, x: number, y: number) => void>(),
    measureText: (text: string) => ({ width: text.length * 15 }),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, callback, type) {
    expect([this.width, this.height, type]).toEqual([1260, 1760, 'image/png'])
    callback(new Blob(['card'], { type }))
  })
  return context
}

function stubImages(width = 0, height = 0) {
  vi.stubGlobal('Image', class {
    naturalWidth = width
    naturalHeight = height
    private _src = ''
    onload?: () => void
    onerror?: () => void

    get src() {
      return this._src
    }

    set src(value: string) {
      this._src = value
      queueMicrotask(() => {
        if (width > 0 && height > 0 && value !== '/featherbase-mark.png')
          this.onload?.()
        else
          this.onerror?.()
      })
    }
  })
}

it('prepares a caption, a direct species link, and a named image', async () => {
  mockCardCanvas()
  stubImages()
  const bird = { name: 'Bar-headed Goose', scientificName: 'Anser indicus', serialNumber: 4 } as Bird
  const card = await prepareBirdCard(bird, '', true)

  expect(card.text).toBe('Today’s bird on FeatherBase: Bar-headed Goose')
  expect(card.url).toBe('https://featherbase.netlify.app/bird/4')
  expect(card.files[0].name).toBe('featherbase-4.png')
  expect(card.files[0].type).toBe('image/png')
})

it('keeps long names above the stats strip and includes concise field stats', async () => {
  const context = mockCardCanvas()
  stubImages()
  const bird = {
    name: 'A deliberately long species name for checking two lines of card text',
    scientificName: 'Dendrocygna bicolor',
    serialNumber: 1,
    commonGroup: 'Ducks, Geese, and Waterfowl',
    iucnStatus: 'LC',
    rarity: 4,
    habitat: ['Freshwater wetlands'],
    size: 'Large',
    lengthCm: 50,
    wingspanCm: { min: 85, max: 95 },
    diet: ['Aquatic plants'],
    bestSeenAt: ['Chilika Lake, Odisha', 'Vembanad Lake'],
  } as Bird
  const blob = await generateCard(bird, '', true)
  expect(blob.type).toBe('image/png')
  const labels = context.fillText.mock.calls.map(([label]) => label)
  expect(labels).toEqual(expect.arrayContaining([
    'FeatherBase',
    '0001',
    'BIRD OF THE DAY',
    'No photo available',
    'Dendrocygna bicolor',
    'BEST SEEN AT',
    'Chilika Lake, Odisha',
    'IUCN',
    'LC',
  ]))
  expect(labels).toContain('featherbase.netlify.app/bird/1')
  const titleLines = context.fillText.mock.calls.filter(([, , y]) => y === 588 || y === 632)
  const scientificName = context.fillText.mock.calls.find(([text]) => text === bird.scientificName)!
  expect(titleLines).toHaveLength(2)
  expect(scientificName[2]).toBeLessThan(696)
  // Clean borderless collector frame and borderless serial badge
  expect(context.moveTo).toHaveBeenCalledTimes(0)
  expect(context.stroke).not.toHaveBeenCalled()
})

it.each([
  { width: 630, height: 900 },
  { width: 830, height: 400 },
])('fills the photo plate edge-to-edge without letterbox bars for $width × $height', async ({ width, height }) => {
  const context = mockCardCanvas()
  stubImages(width, height)

  const bird = { name: 'Red-breasted Goose', scientificName: 'Branta ruficollis', serialNumber: 3, commonGroup: 'Geese' } as Bird
  await generateCard(bird, '/fixture.jpg')

  const photoCall = context.drawImage.mock.calls.find(call => call.length === 9)
  expect(photoCall).toBeTruthy()
  const [, sx, sy, sw, sh, dx, dy, dw, dh] = photoCall!
  expect(sx).toBeGreaterThanOrEqual(0)
  expect(sy).toBeGreaterThanOrEqual(0)
  expect(sx + sw).toBeLessThanOrEqual(width + 0.01)
  expect(sy + sh).toBeLessThanOrEqual(height + 0.01)
  expect([dx, dy, dw, dh]).toEqual([28, 98, 574, 432])
})

it.each([
  'https://static.avicommons.org/fuwduc-339539195-480.jpg',
  'https://static.avicommons.org/tunswa-AKom1aC695IZABRL-480.jpg',
])('routes AviCommons photo %s through the same-origin proxy first', async (aviUrl) => {
  mockCardCanvas()
  const requested: string[] = []
  vi.stubGlobal('Image', class {
    naturalWidth = 480
    naturalHeight = 320
    crossOrigin = ''
    private _src = ''
    onload?: () => void
    onerror?: () => void

    get src() {
      return this._src
    }

    set src(value: string) {
      this._src = value
      requested.push(value)
      queueMicrotask(() => {
        if (value.startsWith('/v1.0/birds/image-proxy?url='))
          this.onload?.()
        else
          this.onerror?.()
      })
    }
  })

  const bird = { name: 'Tundra Swan', scientificName: 'Cygnus columbianus', serialNumber: 11 } as Bird
  await generateCard(bird, aviUrl)

  expect(requested).toContain(`/v1.0/birds/image-proxy?url=${encodeURIComponent(aviUrl)}`)
})
