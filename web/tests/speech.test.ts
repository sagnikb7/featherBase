import { describe, expect, it } from 'vitest'
import { formatNarrationText, pickBestVoice, rankVoice } from '../src/composables/speech'
import type { VoiceLike } from '../src/composables/speech'

const basicLocal: VoiceLike = { name: 'Fred', lang: 'en-US', localService: true }
const enhancedLocal: VoiceLike = { name: 'Rishi (Enhanced)', lang: 'en-IN', localService: true }
const macLocal: VoiceLike = { name: 'Daniel', lang: 'en-GB', localService: true }
const googleCloud: VoiceLike = { name: 'Google UK English Female', lang: 'en-GB', localService: false }
const neuralCloud: VoiceLike = { name: 'Microsoft Neerja Online (Natural)', lang: 'en-IN', localService: false }
const nonEnglish: VoiceLike = { name: 'Google Français', lang: 'fr-FR', localService: false }

describe('smart voice selection', () => {
  it('prefers online neural Indian English voice when internet is available', () => {
    const picked = pickBestVoice([basicLocal, macLocal, googleCloud, neuralCloud, nonEnglish], true)
    expect(picked?.name).toBe('Microsoft Neerja Online (Natural)')
  })

  it('skips cloud-only voices when offline and picks the best local voice', () => {
    const picked = pickBestVoice([basicLocal, enhancedLocal, googleCloud, neuralCloud], false)
    expect(picked?.name).toBe('Rishi (Enhanced)')
    expect(rankVoice(googleCloud, false)).toBe(-1)
  })

  it('falls back to a curated local voice when offline with no enhanced voice', () => {
    const picked = pickBestVoice([basicLocal, macLocal, googleCloud], false)
    expect(picked?.name).toBe('Daniel')
  })

  it('rejects non-English voices and handles empty lists safely', () => {
    expect(pickBestVoice([nonEnglish], true)).toBeNull()
    expect(pickBestVoice([], false)).toBeNull()
  })

  it('formats natural narration text cleanly', () => {
    expect(formatNarrationText('Dalmatian Pelican', 'Large  pelican · dark grey legs.'))
      .toBe('Dalmatian Pelican. Large pelican, dark grey legs.')
  })
})
