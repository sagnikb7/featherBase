import { describe, expect, it } from 'vitest'
import { shouldPromptHdVoice, splitIntoSentences } from '../src/composables/hdVoice'

describe('hd voice prompt eligibility', () => {
  it('opens after 2 listens when supported, online, not downloaded, and not dismissed', () => {
    expect(shouldPromptHdVoice({
      listenCount: 1,
      downloaded: false,
      dismissed: false,
      online: true,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 2,
      downloaded: false,
      dismissed: false,
      online: true,
      supported: true,
    })).toBe(true)
  })

  it('suppresses prompt when offline, dismissed, downloaded, or unsupported', () => {
    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: false,
      dismissed: false,
      online: false,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: false,
      dismissed: true,
      online: true,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: true,
      dismissed: false,
      online: true,
      supported: true,
    })).toBe(false)

    expect(shouldPromptHdVoice({
      listenCount: 5,
      downloaded: false,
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
})
