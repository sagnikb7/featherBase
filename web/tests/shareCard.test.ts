// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sharePreparedBirdCard } from '../src/composables/shareCard'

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
