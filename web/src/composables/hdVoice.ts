import { ref } from 'vue'
import { showToast } from './toast'

const STORAGE_KEYS = {
  listenCount: 'fb:hd-voice:listen-count',
  downloaded: 'fb:hd-voice:downloaded',
  enabled: 'fb:hd-voice:enabled',
  dismissed: 'fb:hd-voice:dismissed',
} as const

export const HD_VOICE_ID = 'af_heart'
export const HD_VOICE_LABEL = 'HD Voice'
export const HD_VOICE_PROMPT_THRESHOLD = 2

export interface PromptEligibilityInput {
  listenCount: number
  downloaded: boolean
  downloading: boolean
  dismissed: boolean
  online: boolean
  supported: boolean
}

export function shouldPromptHdVoice({
  listenCount,
  downloaded,
  downloading,
  dismissed,
  online,
  supported,
}: PromptEligibilityInput): boolean {
  return supported && online && !downloaded && !downloading && !dismissed && listenCount >= HD_VOICE_PROMPT_THRESHOLD
}

const MAX_CLAUSE_LENGTH = 110
const MAX_AUDIO_CACHE_ENTRIES = 24

function splitLongSentence(sentence: string): string[] {
  if (sentence.length <= MAX_CLAUSE_LENGTH)
    return [sentence]

  const clauses = sentence.match(/[^;:]+(?:[;:]+|$)/g) ?? [sentence]
  const refined: string[] = []
  for (const rawClause of clauses) {
    const clause = rawClause.trim()
    if (!clause)
      continue
    if (clause.length <= MAX_CLAUSE_LENGTH) {
      refined.push(clause)
      continue
    }
    const commaParts = clause.split(/,\s+/)
    let current = ''
    for (const part of commaParts) {
      const candidate = current ? `${current}, ${part}` : part
      if (current && candidate.length > MAX_CLAUSE_LENGTH) {
        refined.push(current)
        current = part
      }
      else {
        current = candidate
      }
    }
    if (current)
      refined.push(current)
  }
  return refined
}

/**
 * Splits narration prose into natural sentence chunks (and breaks very long
 * sentences on clause punctuation) so the first chunk starts playing quickly
 * while later chunks synthesize in the background.
 */
export function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned)
    return []
  const parts = cleaned.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [cleaned]
  return parts
    .map(part => part.trim())
    .filter(Boolean)
    .flatMap(splitLongSentence)
}

function readBool(key: string): boolean {
  if (typeof localStorage === 'undefined')
    return false
  return localStorage.getItem(key) === '1'
}

function readInt(key: string): number {
  if (typeof localStorage === 'undefined')
    return 0
  const parsed = Number.parseInt(localStorage.getItem(key) ?? '0', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

function writeBool(key: string, value: boolean) {
  if (typeof localStorage === 'undefined')
    return
  localStorage.setItem(key, value ? '1' : '0')
}

export function isHdVoiceFeatureEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_HD_VOICE === 'true'
}

function isSupported(): boolean {
  return isHdVoiceFeatureEnabled() && typeof window !== 'undefined' && typeof Worker !== 'undefined' && typeof caches !== 'undefined'
}

export type HdVoiceStatus = 'idle' | 'downloading' | 'ready' | 'error'

const listenCount = ref(readInt(STORAGE_KEYS.listenCount))
const downloaded = ref(readBool(STORAGE_KEYS.downloaded))
const enabled = ref(readBool(STORAGE_KEYS.enabled))
const dismissed = ref(readBool(STORAGE_KEYS.dismissed))
const status = ref<HdVoiceStatus>(downloaded.value ? 'ready' : 'idle')
const progress = ref(downloaded.value ? 100 : 0)
const errorMessage = ref<string | null>(null)
const promptOpen = ref(false)
const supported = isSupported()

let worker: Worker | null = null
let requestId = 0
let prewarmStarted = false
const pendingAudio = new Map<number, { resolve: (buf: ArrayBuffer) => void, reject: (err: Error) => void }>()
const audioCache = new Map<string, ArrayBuffer>()

function cacheAudio(key: string, buffer: ArrayBuffer) {
  if (audioCache.has(key))
    audioCache.delete(key)
  audioCache.set(key, buffer)
  if (audioCache.size > MAX_AUDIO_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value
    if (oldestKey !== undefined)
      audioCache.delete(oldestKey)
  }
}

function ensureWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../workers/kokoro.worker.ts', import.meta.url), { type: 'module' })
    worker.addEventListener('message', (event: MessageEvent) => {
      const msg = event.data
      if (msg.type === 'progress') {
        progress.value = msg.progress
      }
      else if (msg.type === 'ready') {
        const wasDownloading = status.value === 'downloading'
        downloaded.value = true
        enabled.value = true
        status.value = 'ready'
        progress.value = 100
        errorMessage.value = null
        writeBool(STORAGE_KEYS.downloaded, true)
        writeBool(STORAGE_KEYS.enabled, true)
        if (wasDownloading)
          showToast('HD Voice is ready for offline use.', 'success')
      }
      else if (msg.type === 'error') {
        const wasDownloading = status.value === 'downloading'
        prewarmStarted = false
        if (wasDownloading) {
          status.value = 'error'
          errorMessage.value = msg.error || 'Could not download HD Voice.'
          showToast(errorMessage.value ?? 'Could not download HD Voice.', 'error')
        }
      }
      else if (msg.type === 'audio') {
        const entry = pendingAudio.get(msg.id)
        if (entry) {
          pendingAudio.delete(msg.id)
          entry.resolve(msg.buffer)
        }
      }
      else if (msg.type === 'audio-error') {
        const entry = pendingAudio.get(msg.id)
        if (entry) {
          pendingAudio.delete(msg.id)
          entry.reject(new Error(msg.error || 'HD Voice synthesis failed'))
        }
      }
    })
  }
  return worker
}

function recordListen() {
  listenCount.value += 1
  if (typeof localStorage !== 'undefined')
    localStorage.setItem(STORAGE_KEYS.listenCount, String(listenCount.value))
}

function maybeOpenPrompt() {
  if (promptOpen.value)
    return
  const online = typeof navigator === 'undefined' ? true : navigator.onLine
  if (shouldPromptHdVoice({
    listenCount: listenCount.value,
    downloaded: downloaded.value,
    downloading: status.value === 'downloading',
    dismissed: dismissed.value,
    online,
    supported,
  })) {
    promptOpen.value = true
  }
}

function dismissPrompt() {
  dismissed.value = true
  promptOpen.value = false
  writeBool(STORAGE_KEYS.dismissed, true)
}

export const HD_VOICE_RUNTIME_CACHE = 'featherbase-hd-voice-runtime'

function downloadHdVoice() {
  if (!supported || status.value === 'downloading')
    return
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    status.value = 'error'
    errorMessage.value = 'Connect to the internet to download HD Voice.'
    return
  }
  navigator.storage?.persist?.().catch(() => {})
  status.value = 'downloading'
  progress.value = 0
  errorMessage.value = null
  ensureWorker().postMessage({ type: 'init' })
}

async function verifyCachePresence() {
  if (!supported || !downloaded.value)
    return
  try {
    const keys = await caches.keys()
    const hasModel = keys.some(k => /transformers|kokoro|onnx|hf-/i.test(k))
    if (!hasModel) {
      downloaded.value = false
      enabled.value = false
      status.value = 'idle'
      progress.value = 0
      writeBool(STORAGE_KEYS.downloaded, false)
      writeBool(STORAGE_KEYS.enabled, false)
    }
  }
  catch {
    // non-critical
  }
}

function setHdVoiceEnabled(value: boolean) {
  enabled.value = value
  writeBool(STORAGE_KEYS.enabled, value)
}

async function removeHdVoice() {
  for (const [, pending] of pendingAudio)
    pending.reject(new Error('HD Voice removed'))
  pendingAudio.clear()
  audioCache.clear()
  prewarmStarted = false
  if (worker) {
    worker.terminate()
    worker = null
  }
  if (typeof caches !== 'undefined') {
    const keys = await caches.keys()
    await Promise.all(
      keys
        .filter(k => k === HD_VOICE_RUNTIME_CACHE || /transformers|kokoro|onnx|hf-/i.test(k))
        .map(k => caches.delete(k)),
    )
  }
  downloaded.value = false
  enabled.value = false
  status.value = 'idle'
  progress.value = 0
  errorMessage.value = null
  writeBool(STORAGE_KEYS.downloaded, false)
  writeBool(STORAGE_KEYS.enabled, false)
  showToast('HD Voice removed.', 'info')
}

function prewarm() {
  if (!supported || !downloaded.value || !enabled.value || prewarmStarted)
    return
  prewarmStarted = true
  ensureWorker().postMessage({ type: 'init' })
}

async function synthesizeSentence(text: string): Promise<ArrayBuffer | null> {
  if (!supported || !downloaded.value || !enabled.value)
    return null
  const cacheKey = `${HD_VOICE_ID}:${text}`
  const cached = audioCache.get(cacheKey)
  if (cached)
    return cached
  try {
    const w = ensureWorker()
    const id = ++requestId
    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      pendingAudio.set(id, { resolve, reject })
      w.postMessage({ type: 'synthesize', id, text, voice: HD_VOICE_ID })
    })
    cacheAudio(cacheKey, buffer)
    return buffer
  }
  catch {
    return null
  }
}

export function useHdVoice() {
  return {
    supported,
    listenCount,
    downloaded,
    enabled,
    dismissed,
    status,
    progress,
    errorMessage,
    promptOpen,
    recordListen,
    maybeOpenPrompt,
    dismissPrompt,
    downloadHdVoice,
    verifyCachePresence,
    setHdVoiceEnabled,
    removeHdVoice,
    prewarm,
    synthesizeSentence,
  }
}
