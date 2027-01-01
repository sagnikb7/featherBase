import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { HD_VOICE_LABEL, splitIntoSentences, useHdVoice } from './hdVoice'

export interface VoiceLike {
  name: string
  lang: string
  localService: boolean
  default?: boolean
}

const NEURAL_HINT_RE = /\b(?:natural|neural|enhanced|premium|studio|wavenet|siri|online)\b/i
const CLOUD_QUALITY_RE = /\b(?:google|aria|jenny|guy|sonia|libby|neerja|prabhat)\b/i
const LOCAL_QUALITY_RE = /\b(?:samantha|daniel|moira|rishi|tessa|karen|serena|martha)\b/i

function langBonus(lang: string): number {
  const lower = lang.toLowerCase()
  if (lower.startsWith('en-in'))
    return 18
  if (lower.startsWith('en-gb'))
    return 14
  if (lower.startsWith('en-us'))
    return 12
  if (lower.startsWith('en-au') || lower.startsWith('en-ie') || lower.startsWith('en-nz'))
    return 10
  if (lower.startsWith('en'))
    return 6
  return -1000
}

/**
 * Scores a browser SpeechSynthesisVoice for English field-guide narration.
 * Returns -1 when the voice is ineligible (non-English or cloud-only while offline).
 */
export function rankVoice(voice: VoiceLike, isOnline: boolean): number {
  const baseLang = langBonus(voice.lang)
  if (baseLang < 0)
    return -1

  // Cloud voices hang or silently fail without internet access.
  if (!voice.localService && !isOnline)
    return -1

  let score = baseLang
  if (NEURAL_HINT_RE.test(voice.name))
    score += 100
  if (!voice.localService && isOnline && CLOUD_QUALITY_RE.test(voice.name))
    score += 80
  if (!voice.localService && isOnline)
    score += 20
  if (LOCAL_QUALITY_RE.test(voice.name))
    score += 35
  if (voice.default)
    score += 5
  return score
}

/**
 * Picks the highest-ranked voice available for the current connectivity state.
 */
export function pickBestVoice<T extends VoiceLike>(voices: readonly T[], isOnline: boolean): T | null {
  let best: T | null = null
  let bestScore = -1

  for (const voice of voices) {
    const score = rankVoice(voice, isOnline)
    if (score > bestScore) {
      bestScore = score
      best = voice
    }
  }

  return best
}

export function formatNarrationText(name: string, identification: string): string {
  const cleanName = name.trim()
  const cleanBody = identification
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!cleanBody)
    return cleanName
  if (!cleanName)
    return cleanBody
  return `${cleanName}. ${cleanBody}`
}

export function useSpeech() {
  const hdVoice = useHdVoice()
  const isBrowserSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const isSupported = isBrowserSupported || hdVoice.supported
  const isSpeaking = ref(false)
  const isPreparing = ref(false)
  const activeVoiceName = ref<string | null>(null)
  const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const voices = shallowRef<SpeechSynthesisVoice[]>([])

  let currentAudio: HTMLAudioElement | null = null
  let currentObjectUrl: string | null = null
  let playbackRunId = 0
  let prewarmTimer: number | null = null

  function refreshVoices() {
    if (!isBrowserSupported)
      return
    voices.value = window.speechSynthesis.getVoices()
  }

  function handleConnectivity() {
    isOnline.value = navigator.onLine
  }

  function releaseAudio() {
    if (currentAudio) {
      currentAudio.pause()
      currentAudio.src = ''
      currentAudio = null
    }
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl)
      currentObjectUrl = null
    }
  }

  function stop(fromUser = false) {
    const wasSpeaking = isSpeaking.value
    playbackRunId += 1
    releaseAudio()
    if (isBrowserSupported)
      window.speechSynthesis.cancel()
    isSpeaking.value = false
    isPreparing.value = false
    activeVoiceName.value = null
    if (fromUser && wasSpeaking)
      hdVoice.maybeOpenPrompt()
  }

  function speakWithBrowser(text: string, runId: number) {
    if (!isBrowserSupported) {
      isSpeaking.value = false
      return
    }
    refreshVoices()
    const utterance = new SpeechSynthesisUtterance(text)
    const chosen = pickBestVoice(voices.value, isOnline.value)
    if (chosen) {
      utterance.voice = chosen
      utterance.lang = chosen.lang
      activeVoiceName.value = chosen.name
    }
    else {
      utterance.lang = 'en-IN'
      activeVoiceName.value = null
    }

    utterance.rate = 0.96
    utterance.pitch = 1.0
    utterance.onstart = () => {
      if (runId === playbackRunId)
        isSpeaking.value = true
    }
    utterance.onend = () => {
      if (runId === playbackRunId) {
        isSpeaking.value = false
        hdVoice.maybeOpenPrompt()
      }
    }
    utterance.onerror = () => {
      if (runId === playbackRunId)
        isSpeaking.value = false
    }

    window.speechSynthesis.speak(utterance)
  }

  async function speakWithHdVoice(text: string, runId: number): Promise<boolean> {
    const sentences = splitIntoSentences(text)
    if (!sentences.length)
      return false

    isSpeaking.value = true
    isPreparing.value = true
    activeVoiceName.value = HD_VOICE_LABEL

    // Pre-synthesize the next chunk while the current one plays.
    let nextBufferPromise = hdVoice.synthesizeSentence(sentences[0])

    for (let i = 0; i < sentences.length; i += 1) {
      const buffer = await nextBufferPromise
      if (runId !== playbackRunId)
        return true
      if (!buffer) {
        isPreparing.value = false
        return false
      }

      isPreparing.value = false

      if (i + 1 < sentences.length)
        nextBufferPromise = hdVoice.synthesizeSentence(sentences[i + 1])

      releaseAudio()
      currentObjectUrl = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
      const audio = new Audio(currentObjectUrl)
      currentAudio = audio

      const finished = await new Promise<boolean>((resolve) => {
        audio.onended = () => resolve(true)
        audio.onerror = () => resolve(false)
        audio.play().catch(() => resolve(false))
      })

      if (runId !== playbackRunId)
        return true
      if (!finished)
        return false
    }

    releaseAudio()
    isSpeaking.value = false
    isPreparing.value = false
    return true
  }

  function speak(text: string) {
    if (!isSupported || !text.trim())
      return
    stop()
    hdVoice.recordListen()
    const runId = playbackRunId

    if (hdVoice.supported && hdVoice.downloaded.value && hdVoice.enabled.value) {
      speakWithHdVoice(text, runId).then((ok) => {
        if (!ok && runId === playbackRunId) {
          releaseAudio()
          speakWithBrowser(text, runId)
        }
      })
      return
    }

    speakWithBrowser(text, runId)
  }

  onMounted(() => {
    if (isBrowserSupported) {
      refreshVoices()
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices)
    }
    window.addEventListener('online', handleConnectivity)
    window.addEventListener('offline', handleConnectivity)
    if (hdVoice.supported && hdVoice.downloaded.value && hdVoice.enabled.value) {
      prewarmTimer = window.setTimeout(() => {
        prewarmTimer = null
        hdVoice.prewarm()
      }, 400)
    }
  })

  onUnmounted(() => {
    if (prewarmTimer !== null) {
      window.clearTimeout(prewarmTimer)
      prewarmTimer = null
    }
    stop()
    if (isBrowserSupported)
      window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices)
    window.removeEventListener('online', handleConnectivity)
    window.removeEventListener('offline', handleConnectivity)
  })

  return {
    isSupported,
    isSpeaking,
    isPreparing,
    activeVoiceName,
    speak,
    stop,
  }
}
