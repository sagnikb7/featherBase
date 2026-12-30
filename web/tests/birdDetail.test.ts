import { afterEach, describe, expect, it, vi } from 'vitest'
import { birdLocationLinks, prepareAdjacentBird, resolveBirdNeighbors, takePreparedBird } from '../src/composables/birdDetail'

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

describe('resolving missing neighbor labels', () => {
  it('resolves consecutive species with one catalog request', async () => {
    vi.stubGlobal('fetch', fetchMock)
    page([8, 9, 10], 2)

    expect(await resolveBirdNeighbors(9, new AbortController().signal)).toEqual({ previous: 8, next: 10 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('skips gaps between pages and shares the lookup across both directions', async () => {
    vi.stubGlobal('fetch', fetchMock)
    page([1, 9], 2)
    page([15, 21], 2)

    expect(await resolveBirdNeighbors(9, new AbortController().signal)).toEqual({ previous: 1, next: 15 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('reports first and last even if the catalog starts late or has gaps', async () => {
    vi.stubGlobal('fetch', fetchMock)
    page([2, 9], 1)
    page([2, 9], 1)

    const signal = new AbortController().signal
    expect(await resolveBirdNeighbors(2, signal)).toEqual({ previous: null, next: 9 })
    expect(await resolveBirdNeighbors(9, signal)).toEqual({ previous: 2, next: null })
  })
})

describe('where to look search links', () => {
  it('encodes the complete location in a Google search', () => {
    const [link] = birdLocationLinks(['  Campbell Bay, Nicobar Islands & nearby reefs  '])
    const url = new URL(link.href)

    expect(link.name).toBe('Campbell Bay, Nicobar Islands & nearby reefs')
    expect(url.origin + url.pathname).toBe('https://www.google.com/search')
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: link.name })
  })

  it('handles legacy lists and omits empty or repeated locations', () => {
    expect(birdLocationLinks('Nicobar Islands, , Great Nicobar, Nicobar Islands').map(link => link.name))
      .toEqual(['Nicobar Islands', 'Great Nicobar'])
    expect(birdLocationLinks()).toEqual([])
  })
})
