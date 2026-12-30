import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepareAdjacentBird, takePreparedBird } from '../src/composables/birdDetail'

const fetchMock = vi.fn<typeof fetch>()

function detail(serialNumber: number) {
  const bird = { serialNumber, name: `Species ${serialNumber}` }
  fetchMock.mockResolvedValueOnce(Response.json({ success: true, data: bird }))
  return bird
}

function missing() {
  fetchMock.mockResolvedValueOnce(Response.json({ success: false, data: {} }))
}

function page(serials: number[], totalPages: number) {
  fetchMock.mockResolvedValueOnce(Response.json({
    success: true,
    data: serials.map(serialNumber => ({ serialNumber })),
    pagination: { totalPages },
  }))
}

afterEach(() => {
  takePreparedBird(-1)
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('preparing the next species', () => {
  it('hands off an adjacent species with one request', async () => {
    vi.stubGlobal('fetch', fetchMock)
    const next = detail(42)

    expect(await prepareAdjacentBird(41, 1, new AbortController().signal)).toBe(42)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(takePreparedBird(42)).toEqual(next)
    expect(takePreparedBird(42)).toBeNull()
  })

  it('looks up the first available serial beyond a gap', async () => {
    vi.stubGlobal('fetch', fetchMock)
    missing()
    page([1, 100], 3)
    page([104, 205], 3)
    page([220, 242], 3)
    detail(220)

    expect(await prepareAdjacentBird(205, 1, new AbortController().signal)).toBe(220)
  })

  it('opens the displayed neighbor directly even when the catalog has a gap', async () => {
    vi.stubGlobal('fetch', fetchMock)
    detail(104)
    const signal = new AbortController().signal

    expect(await prepareAdjacentBird(100, 1, signal, 104)).toBe(104)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/v1.0/birds/104', { signal })
  })

  it('finds the closest earlier species across a gap', async () => {
    vi.stubGlobal('fetch', fetchMock)
    missing()
    page([1, 100], 3)
    page([104, 205], 3)
    page([220, 242], 3)
    detail(205)

    expect(await prepareAdjacentBird(220, -1, new AbortController().signal)).toBe(205)
  })

  it('reports the end without handing off an empty record', async () => {
    vi.stubGlobal('fetch', fetchMock)
    missing()
    page([1, 100], 1)

    expect(await prepareAdjacentBird(100, 1, new AbortController().signal)).toBeNull()
    expect(takePreparedBird(101)).toBeNull()
  })

  it('surfaces offline responses so the current species can stay open', async () => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValueOnce(Response.json({ success: false }, { status: 503 }))

    await expect(prepareAdjacentBird(41, 1, new AbortController().signal)).rejects.toThrow('Could not load species')
    expect(takePreparedBird(42)).toBeNull()
  })
})
