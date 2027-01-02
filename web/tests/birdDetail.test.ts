import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { birdLocationLinks, fetchBirdDetail, prepareBird, takePreparedBird } from '../src/composables/birdDetail'
import { serveCatalog } from './serveCatalog'

const owl = { name: 'Brown Fish Owl', order: 'Strigiformes', family: 'Strigidae', commonGroup: 'Owls' }

beforeEach(() => {
  serveCatalog([
    { ...owl, serialNumber: 2 },
    { ...owl, serialNumber: 9, name: 'Spotted Owlet' },
    { ...owl, serialNumber: 15, name: 'Indian Roller', order: 'Coraciiformes', family: 'Coraciidae', commonGroup: 'Rollers' },
  ])
})

afterEach(() => {
  takePreparedBird(-1)
  vi.unstubAllGlobals()
})

describe('bird details', () => {
  it('adds neighbors across gaps, catalog counts, and the taxonomy glossary', async () => {
    const bird = await fetchBirdDetail(9)
    expect(bird).toMatchObject({
      name: 'Spotted Owlet',
      neighbors: { previous: 2, next: 15 },
      taxonomyCounts: { order: 2, family: 2, group: 2 },
      taxonomyMeta: { order: { name: 'Strigiformes' }, family: { name: 'Strigidae' } },
    })
    expect((await fetchBirdDetail(2))?.neighbors).toEqual({ previous: null, next: 9 })
    expect((await fetchBirdDetail(15))?.neighbors).toEqual({ previous: 9, next: null })
  })

  it('returns nothing for a serial that is not in the catalog', async () => {
    expect(await fetchBirdDetail(3)).toBeNull()
  })

  it('hands the next species over once', async () => {
    await prepareBird(15)
    expect(takePreparedBird(15)?.name).toBe('Indian Roller')
    expect(takePreparedBird(15)).toBeNull()
    await expect(prepareBird(3)).rejects.toThrow()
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
