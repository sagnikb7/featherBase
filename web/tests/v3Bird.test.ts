import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Bird, BirdOrnithologyVerification, BirdVerification } from '../src/types/common'
import {
  V3_PIPELINE_SIGNATURE,
  buildSimilarSpeciesItems,
  buildV3MonographModel,
  canonicalBirdName,
  formatFieldIndexHeading,
  hasActiveHomeFilter,
  isPlainPrimaryClick,
  isV3PipelineBird,
  navigateToSimilarSpecies,
  normalizeSimilarSpeciesQuery,
  parseHomeRouteFilters,
  resolveArchivalNotice,
  resolveSimilarSpeciesSerial,
  resolveV3Locations,
  resolveV3MovementFacts,
  resolveV3Reference,
} from '../src/composables/v3Bird'

const fetchMock = vi.fn<typeof fetch>()

function makeBird(overrides: Partial<Bird> = {}): Bird {
  const ornithology: BirdOrnithologyVerification = {
    pipelineVersion: V3_PIPELINE_SIGNATURE,
    verified: true,
    status: 'verified',
    date: '2026-12-31',
    source: 'Wikipedia+eBird',
    draftModel: 'Gemini 4 Hydrogen (flash)',
    verifierModel: 'Gemini 4 Neon (pro)',
  }
  const verification: BirdVerification = {
    ornithology,
  }

  return {
    _id: 'bird-1',
    name: 'Fulvous Whistling Duck',
    scientificName: 'Dendrocygna bicolor',
    serialNumber: 1,
    hash: 'abc123',
    iucnStatus: 'LC',
    habitat: ['wetlands', 'marshes'],
    distributionRangeSize: 'very large',
    bestSeenAt: ['Kaziranga National Park, Assam'],
    migrationStatus: 'local migrant',
    seasonalityInIndia: 'year-round',
    order: 'Anseriformes',
    family: 'Anatidae',
    commonGroup: 'Ducks, Geese, and Waterfowl',
    rarity: 3,
    identification: 'A long-legged duck with rich fulvous plumage.',
    colors: 'buff, brown, rufous, black, white, grey',
    size: 'medium',
    lengthCm: 49,
    weightG: { min: 712, max: 1050 },
    wingspanCm: { min: 85, max: 95 },
    callDescription: 'A clear whistling kee-wee-ooo call.',
    juvenileDescription: 'Paler underparts and duller flanks.',
    similarSpecies: ['Lesser Whistling-Duck', 'Knob-billed Duck'],
    diet: ['seeds', 'bulbs'],
    speciesCode: 'fuwduc',
    wikipediaUrl: 'https://en.wikipedia.org/wiki/Fulvous_whistling_duck',
    version: '2026.12',
    pipelineVersion: V3_PIPELINE_SIGNATURE,
    verification,
    created_at: '2024-06-17T00:00:00.000Z',
    updated_at: '2026-12-30T00:00:00.000Z',
    __v: 0,
    meta: { images: [{ file: 'duck.jpg', cdn: 'https://cdn.example/duck.jpg', tags: ['adult'] }] },
    ...overrides,
  }
}

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('isV3PipelineBird', () => {
  it('activates strictly for fb-pipeline-v3.0 records', () => {
    expect(isV3PipelineBird(makeBird())).toBe(true)
    expect(isV3PipelineBird(makeBird({
      pipelineVersion: undefined,
      verification: { ornithology: { pipelineVersion: V3_PIPELINE_SIGNATURE } },
    }))).toBe(true)
  })

  it('keeps legacy v1 and v2 records on the classic experience', () => {
    expect(isV3PipelineBird(null)).toBe(false)
    expect(isV3PipelineBird(undefined)).toBe(false)
    expect(isV3PipelineBird(makeBird({
      pipelineVersion: undefined,
      version: undefined,
      verification: { scientificName: { verified: true } },
    }))).toBe(false)
    expect(isV3PipelineBird(makeBird({
      pipelineVersion: undefined,
      version: '2026.04',
      verification: { scientificName: { verified: true } },
    }))).toBe(false)
  })
})

describe('resolveArchivalNotice', () => {
  it('renders an archival notice for unphotographed or extirpated v3 species', () => {
    const pinkHeadedDuck = makeBird({
      serialNumber: 33,
      name: 'Pink-headed Duck',
      iucnStatus: 'CR',
      seasonalityInIndia: 'extirpated',
      meta: { imageStatus: 'no_images_available', images: [] },
    })
    const notice = resolveArchivalNotice(pinkHeadedDuck, 0)
    expect(notice).toMatchObject({
      eyebrow: 'Archival taxon · Historical record',
      title: 'No confirmed field photographs',
    })
    expect(notice?.description).toContain('extirpated in India')

    const manipurQuail = makeBird({
      serialNumber: 64,
      iucnStatus: 'CR',
      seasonalityInIndia: 'resident',
      meta: { images: [] },
    })
    expect(resolveArchivalNotice(manipurQuail, 0)?.eyebrow).toBe('Archival taxon')
  })

  it('does not treat photographed or pending LC records as archival', () => {
    expect(resolveArchivalNotice(makeBird({ iucnStatus: 'CR' }), 4)).toBeNull()
    expect(resolveArchivalNotice(makeBird({
      serialNumber: 601,
      iucnStatus: 'LC',
      seasonalityInIndia: 'vagrant',
      meta: { images: [] },
    }), 0)).toBeNull()
  })
})

describe('similar species normalization and lookup', () => {
  it('strips morph qualifiers while keeping display labels intact', () => {
    expect(normalizeSimilarSpeciesQuery('Plaintive cuckoo (hepatic morph)')).toBe('Plaintive cuckoo')
    expect(canonicalBirdName('Lesser Whistling-Duck')).toBe('lesser whistling duck')
    expect(canonicalBirdName('Grey Francolin')).toBe('gray francolin')

    const items = buildSimilarSpeciesItems([
      'Plaintive cuckoo (hepatic morph)',
      'Lesser Whistling-Duck',
      'lesser whistling-duck',
    ])
    expect(items).toEqual([
      {
        label: 'Plaintive cuckoo (hepatic morph)',
        query: 'Plaintive cuckoo',
        href: '/?q=Plaintive%20cuckoo',
      },
      {
        label: 'Lesser Whistling-Duck',
        query: 'Lesser Whistling-Duck',
        href: '/?q=Lesser%20Whistling-Duck',
      },
    ])
  })

  it('resolves cataloged confusion species across hyphen and grey/gray differences', async () => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValueOnce(Response.json({
      success: true,
      data: [
        { id: 2, serialNumber: 2, name: 'Lesser Whistling Duck', scientificName: 'Dendrocygna javanica' },
      ],
    }))

    expect(await resolveSimilarSpeciesSerial('Lesser Whistling-Duck')).toBe(2)

    fetchMock.mockResolvedValueOnce(Response.json({
      success: true,
      data: [],
    }))
    expect(await resolveSimilarSpeciesSerial('Barn Swallow')).toBeNull()
  })
})

describe('habitat, provenance, and home route query helpers', () => {
  it('avoids duplicate movement labels when migration and Indian seasonality match', () => {
    expect(resolveV3MovementFacts({
      distributionRangeSize: 'moderate',
      migrationStatus: 'resident',
      seasonalityInIndia: 'resident',
    })).toEqual({
      rangeSize: 'moderate',
      primaryLabel: 'Status in India',
      primaryValue: 'resident',
      secondaryLabel: null,
      secondaryValue: null,
      isExtirpated: false,
    })

    expect(resolveV3MovementFacts({
      distributionRangeSize: 'restricted',
      migrationStatus: 'resident',
      seasonalityInIndia: 'extirpated',
    })).toEqual({
      rangeSize: 'restricted',
      primaryLabel: 'Movement',
      primaryValue: 'resident',
      secondaryLabel: 'Presence in India',
      secondaryValue: 'extirpated',
      isExtirpated: true,
    })
  })

  it('keeps real hotspots clickable and marks historical notes as non-link tags', () => {
    const locations = resolveV3Locations([
      'Historical records only (India)',
      'Kaziranga National Park, Assam',
    ])
    expect(locations[0]).toEqual({ name: 'Historical records only (India)', href: null })
    expect(locations[1].href).toContain('https://www.google.com/search?q=')
  })

  it('formats eBird and Wikipedia URLs with scientific-name fallback and clean provenance', () => {
    const ref = resolveV3Reference(makeBird())
    expect(ref).toEqual({
      ebirdSlug: 'fuwduc',
      ebirdUrl: 'https://ebird.org/species/fuwduc',
      ebirdAriaLabel: 'Open Fulvous Whistling Duck on eBird (opens in a new tab)',
      wikipediaUrl: 'https://en.wikipedia.org/wiki/Fulvous_whistling_duck',
      wikipediaAriaLabel: 'Open Fulvous Whistling Duck on Wikipedia (opens in a new tab)',
      links: [
        {
          label: 'eBird',
          url: 'https://ebird.org/species/fuwduc',
          ariaLabel: 'Open Fulvous Whistling Duck on eBird (opens in a new tab)',
          code: 'fuwduc',
        },
        {
          label: 'Wikipedia',
          url: 'https://en.wikipedia.org/wiki/Fulvous_whistling_duck',
          ariaLabel: 'Open Fulvous Whistling Duck on Wikipedia (opens in a new tab)',
          code: null,
        },
      ],
      provenanceText: 'Verified · Wikipedia & eBird · Ornithology v3.0',
      verifiedDate: '2026-12-31',
    })
    expect(ref.provenanceText).not.toContain('Gemini')

    const fallbackRef = resolveV3Reference(makeBird({
      wikipediaUrl: undefined,
      scientificName: 'Dendrocygna bicolor',
    }))
    expect(fallbackRef.wikipediaUrl).toBe('https://en.wikipedia.org/wiki/Dendrocygna_bicolor')
  })

  it('parses homepage view, taxonomy, discovery facets, and search query parameters cleanly', () => {
    const filters = parseHomeRouteFilters({
      order: 'Anseriformes',
      palette: 'Sapphire',
      q: '  Whistling-Duck ',
    })
    expect(filters).toEqual({
      view: '',
      group: '',
      order: 'Anseriformes',
      family: '',
      palette: 'sapphire',
      dietGuild: '',
      movement: '',
      iucn: '',
      bodySize: '',
      hotspot: '',
      rarity: '',
      habitatRealm: '',
      q: 'Whistling-Duck',
    })
    expect(hasActiveHomeFilter(filters)).toBe(true)
    expect(hasActiveHomeFilter(parseHomeRouteFilters({ view: 'all' }))).toBe(false)
    expect(formatFieldIndexHeading(filters)).toBe('Order · Anseriformes')
    expect(formatFieldIndexHeading({ family: 'Anatidae' })).toBe('Family · Anatidae')
    expect(formatFieldIndexHeading({ group: 'Owls', order: 'Strigiformes' })).toBe('Owls')
    expect(formatFieldIndexHeading({ palette: 'sapphire' })).toBe('Plumage · sapphire')
    expect(formatFieldIndexHeading({ bodySize: 'very-large' })).toBe('Size · very large')
    expect(formatFieldIndexHeading({})).toBe('Field Index')
  })
})

describe('buildV3MonographModel and navigateToSimilarSpecies', () => {
  it('builds complete monograph sections and jumps directly to a cataloged confusion species', async () => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValueOnce(Response.json({
      success: true,
      data: [{ id: 2, serialNumber: 2, name: 'Lesser Whistling Duck', scientificName: 'Dendrocygna javanica' }],
    }))

    const model = buildV3MonographModel(makeBird({
      taxonomyMeta: {
        order: { name: 'Anseriformes', commonName: 'Waterfowl', description: 'Web-footed aquatic birds.' },
        family: { name: 'Anatidae', commonName: 'Ducks, geese, and swans', description: 'Cosmopolitan waterfowl family.' },
      },
    }))
    expect(model.hasFieldNotes).toBe(true)
    expect(model.showSimilarHeading).toBe(true)
    expect(model.fieldNotesTitle).toBe('Field Notes')
    expect(model.taxonomyRows).toMatchObject([
      {
        label: 'Order',
        value: 'Anseriformes',
        commonName: 'Waterfowl',
        description: 'Web-footed aquatic birds.',
        to: { path: '/', query: { order: 'Anseriformes' } },
      },
      {
        label: 'Family',
        value: 'Anatidae',
        commonName: 'Ducks, geese, and swans',
        description: 'Cosmopolitan waterfowl family.',
        to: { path: '/', query: { family: 'Anatidae' } },
      },
      { label: 'Group', value: 'Ducks, Geese, and Waterfowl', to: { path: '/', query: { group: 'Ducks, Geese, and Waterfowl' } } },
    ])
    expect(isPlainPrimaryClick({ defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false })).toBe(true)
    expect(isPlainPrimaryClick({ defaultPrevented: false, button: 0, metaKey: true, ctrlKey: false, shiftKey: false, altKey: false })).toBe(false)

    const destinations: unknown[] = []
    await navigateToSimilarSpecies(model.similarItems[0], 1, target => destinations.push(target))
    expect(destinations).toEqual(['/bird/2'])
  })

  it('adapts headings for sparse records and falls back to homepage search for uncataloged species', async () => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValueOnce(Response.json({ success: true, data: [] }))

    const sparseModel = buildV3MonographModel(makeBird({
      callDescription: null,
      juvenileDescription: null,
      similarSpecies: ['Barn Swallow'],
    }))
    expect(sparseModel.showSimilarHeading).toBe(false)
    expect(sparseModel.hasFieldNotes).toBe(true)
    expect(sparseModel.fieldNotesTitle).toBe('Similar in India')

    const emptyNotesModel = buildV3MonographModel(makeBird({
      callDescription: null,
      juvenileDescription: null,
      similarSpecies: [],
    }))
    expect(emptyNotesModel.hasFieldNotes).toBe(false)

    const destinations: unknown[] = []
    await navigateToSimilarSpecies(sparseModel.similarItems[0], 102, target => destinations.push(target))
    expect(destinations).toEqual([{ path: '/', query: { q: 'Barn Swallow' } }])
  })
})
