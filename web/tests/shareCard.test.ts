// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateCard, sharePreparedBirdCard } from '../src/composables/shareCard'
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

    expect(await sharePreparedBirdCard(card, true)).toBe('ready')
    expect(share).not.toHaveBeenCalled()

    userActivation.isActive = true
    expect(await sharePreparedBirdCard(card)).toBe('shared')
    expect(share).toHaveBeenCalledWith(card)
  })

  it('lets the user retry after cancelling the native share sheet', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'))
    vi.stubGlobal('navigator', { share, canShare: () => true })
    expect(await sharePreparedBirdCard(cardData())).toBe('cancelled')
  })

  it('downloads on the first action when sharing files is unsupported', async () => {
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

    expect(await sharePreparedBirdCard(card, true)).toBe('downloaded')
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

it('keeps a long name, conservation status, and facts above the card footer', async () => {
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
  expect(context.fillText).toHaveBeenCalledWith('FeatherBase', 28, 39)
  expect(context.fillText).toHaveBeenCalledWith('0001', 602, 39)
  expect(context.fillText).toHaveBeenCalledWith('No photo available', expect.any(Number), expect.any(Number))
  expect(context.fillText).toHaveBeenCalledWith('LC Least Concern', expect.any(Number), expect.any(Number))
  expect(context.fillText).toHaveBeenCalledWith('Bird of the Day', expect.any(Number), expect.any(Number))
  const titleLines = context.fillText.mock.calls.filter(([, , y]) => y === 514 || y === 559)
  expect(titleLines).toHaveLength(2)
  const [habitat, size, diet, locations] = ['Habitat', 'Size', 'Diet', 'Best seen at']
    .map(label => context.fillText.mock.calls.find(([text]) => text === label)!)
  expect(habitat[2]).toBe(size[2])
  expect(habitat[1]).toBeLessThan(size[1])
  expect(diet[2]).toBeGreaterThan(habitat[2])
  const locationLines = context.fillText.mock.calls.filter(([, x, y]) => x === locations[1] && y > locations[2] && y < 822)
  expect(locationLines).toHaveLength(2)
  expect(locationLines[0][0]).toContain('Kumarakom')
  expect(locationLines[1][0]).toContain('Sanctuary')
})

it.each([
  { width: 630, height: 600, crop: [0, 100, 630, 400] },
  { width: 830, height: 400, crop: [100, 0, 630, 400] },
])('fills the photo panel for an image sized $width × $height', async ({ width, height, crop }) => {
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
  expect(context.drawImage).toHaveBeenCalledWith(expect.any(Object), ...crop, 0, 62, 630, 400)
})
