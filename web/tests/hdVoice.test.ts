import { describe, expect, it, vi } from 'vitest'
import { HD_VOICE_RUNTIME_CACHE, isHdVoiceFeatureEnabled, shouldPromptHdVoice, splitIntoSentences, useHdVoice } from '../src/composables/hdVoice'

describe('hd voice prompt eligibility', () => {
  it('opens after 2 listens when supported, online, not downloaded, and not dismissed', () => {
    expect(shouldPromptHdVoice({
      listenCount: 1,
      downloaded: false,
      downloading: false,
      dismissed: false,
      online: true,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 2,
      downloaded: false,
      downloading: false,
      dismissed: false,
      online: true,
      supported: true,
    })).toBe(true)
  })

  it('suppresses prompt when downloading, offline, dismissed, downloaded, or unsupported', () => {
    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: false,
      downloading: true,
      dismissed: false,
      online: true,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: false,
      downloading: false,
      dismissed: false,
      online: false,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: false,
      downloading: false,
      dismissed: true,
      online: true,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: true,
      downloading: false,
      dismissed: false,
      online: true,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: false,
      downloading: false,
      dismissed: false,
      online: true,
      supported: false,
    })).toBe(false)
  })
})

describe('sentence chunking for Kokoro playback', () => {
  it('splits multi-sentence descriptions cleanly for progressive playback', () => {
    expect(splitIntoSentences('Dalmatian Pelican. Massive white bird with dark legs! Rare in India?'))
      .toEqual([
        'Dalmatian Pelican.',
        'Massive white bird with dark legs!',
        'Rare in India?',
      ])
  })

  it('handles empty and single-sentence text safely', () => {
    expect(splitIntoSentences('   ')).toEqual([])
    expect(splitIntoSentences('Small green bee-eater')).toEqual(['Small green bee-eater'])
  })

  it('splits very long single-sentence descriptions at clause punctuation for faster first playback', () => {
    const longSentence = 'Large glossy green waterbird with a long decurved bill, chestnut-headed plumage in breeding season, dark bronze wings, and long reddish legs.'
    const chunks = splitIntoSentences(longSentence)
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every(chunk => chunk.length <= 110)).toBe(true)
    expect(chunks.join(' ').replace(/,\s*/g, ' ').replace(/\s+/g, ' '))
      .toBe(longSentence.replace(/,\s*/g, ' ').replace(/\s+/g, ' '))
  })
})

describe('hd voice cache removal', () => {
  it('deletes only HD Voice and transformers caches while preserving app and API caches', async () => {
    const deleted: string[] = []
    const cacheNames = [
      'featherbase-shell-0.6.0-abc',
      'featherbase-api-v3',
      HD_VOICE_RUNTIME_CACHE,
      'transformers-cache',
      'kokoro-custom',
    ]
    vi.stubGlobal('caches', {
      keys: vi.fn().mockResolvedValue(cacheNames),
      delete: vi.fn(async (key: string) => {
        deleted.push(key)
        return true
      }),
    })

    const hdVoice = useHdVoice()
    await hdVoice.removeHdVoice()

    expect(deleted.sort()).toEqual([
      HD_VOICE_RUNTIME_CACHE,
      'kokoro-custom',
      'transformers-cache',
    ].sort())
    expect(hdVoice.downloaded.value).toBe(false)
    expect(hdVoice.enabled.value).toBe(false)
    vi.unstubAllGlobals()
  })
})

describe('hd voice feature flag', () => {
  it('defaults to off and enables only when VITE_ENABLE_HD_VOICE is "true"', () => {
    vi.stubEnv('VITE_ENABLE_HD_VOICE', '')
    expect(isHdVoiceFeatureEnabled()).toBe(false)

    vi.stubEnv('VITE_ENABLE_HD_VOICE', 'false')
    expect(isHdVoiceFeatureEnabled()).toBe(false)

    vi.stubEnv('VITE_ENABLE_HD_VOICE', 'true')
    expect(isHdVoiceFeatureEnabled()).toBe(true)

    vi.unstubAllEnvs()
  })
})
