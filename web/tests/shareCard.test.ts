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
  const context = {
    scale: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    arc: vi.fn(),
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

it('prepares a caption, a direct species link, and a named image', async () => {
  mockCardCanvas()
  const bird = { name: 'Bar-headed Goose', scientificName: 'Anser indicus', serialNumber: 4 } as Bird
  const card = await prepareBirdCard(bird, '', true)

  expect(card.text).toBe('Today’s bird on FeatherBase: Bar-headed Goose')
  expect(card.url).toBe('https://featherbase.netlify.app/bird/4')
  expect(card.files[0].name).toBe('featherbase-4.png')
  expect(card.files[0].type).toBe('image/png')
})

it('keeps long names above the footer and leaves detailed facts on the species page', async () => {
  const context = mockCardCanvas()
  const bird = {
    name: 'A deliberately long species name for checking two lines of card text',
    scientificName: 'Dendrocygna bicolor',
    serialNumber: 1,
    commonGroup: 'Ducks, Geese, and Waterfowl',
    iucnStatus: 'LC',
    rarity: 2,
    habitat: ['Freshwater wetlands'],
    size: 'Large',
    lengthCm: 50,
    diet: ['Aquatic plants'],
    bestSeenAt: ['Kumarakom Bird Sanctuary', 'Vembanad Lake'],
  } as Bird
  const blob = await generateCard(bird, '', true)
  expect(blob.type).toBe('image/png')
  const labels = context.fillText.mock.calls.map(([label]) => label)
  expect(labels).toEqual(expect.arrayContaining(['FeatherBase', '0001', 'Bird of the Day', 'No photo available', 'Dendrocygna bicolor']))
  expect(labels).toContain('featherbase.netlify.app/bird/1')
  expect(labels).not.toContain('Habitat')
  expect(labels).not.toContain('Diet')
  const titleLines = context.fillText.mock.calls.filter(([, , y]) => y === 684 || y === 729)
  const scientificName = context.fillText.mock.calls.find(([text]) => text === bird.scientificName)!
  expect(titleLines).toHaveLength(2)
  expect(scientificName[2]).toBeLessThan(812)
})

it.each([
  { width: 630, height: 900 },
  { width: 830, height: 400 },
])('fits the entire photo for an image sized $width × $height', async ({ width, height }) => {
  const context = mockCardCanvas()
  vi.stubGlobal('Image', class {
    naturalWidth = width
    naturalHeight = height
    src = ''
    onload?: () => void

    constructor() {
      queueMicrotask(() => this.onload?.())
    }
  })

  const bird = { name: 'Red-breasted Goose', scientificName: 'Branta ruficollis', serialNumber: 3, commonGroup: 'Geese' } as Bird
  await generateCard(bird, '/fixture.jpg')

  expect(context.drawImage).toHaveBeenCalledTimes(1)
  const [, x, y, drawnWidth, drawnHeight] = context.drawImage.mock.calls[0]
  expect(context.drawImage.mock.calls[0]).toHaveLength(5)
  expect(drawnWidth / drawnHeight).toBeCloseTo(width / height)
  expect(x).toBeGreaterThanOrEqual(28)
  expect(y).toBeGreaterThanOrEqual(82)
  expect(x + drawnWidth).toBeLessThanOrEqual(602)
  expect(y + drawnHeight).toBeLessThanOrEqual(630)
})
