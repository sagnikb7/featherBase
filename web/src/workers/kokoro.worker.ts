/// <reference lib="webworker" />

interface InitMessage {
  type: 'init'
}

interface SynthesizeMessage {
  type: 'synthesize'
  id: number
  text: string
  voice: string
}

type WorkerRequest = InitMessage | SynthesizeMessage

interface KokoroInstance {
  generate: (text: string, options: { voice: string }) => Promise<{ toBlob: () => Blob }>
}

const workerScope = globalThis as unknown as DedicatedWorkerGlobalScope

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX'
let ttsPromise: Promise<KokoroInstance> | null = null

let maxReportedProgress = 0

function reportModelProgress(info: { file?: string, loaded?: number, total?: number, progress?: number }) {
  // Tiny config/tokenizer JSON files finish before the ~92 MB ONNX model even
  // starts streaming; tracking them spikes the bar to 99% immediately.
  if (info.file && !/\.onnx$/i.test(info.file))
    return

  if (typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0) {
    const pct = Math.max(0, Math.min(99, Math.round((info.loaded / info.total) * 100)))
    if (pct > maxReportedProgress) {
      maxReportedProgress = pct
      workerScope.postMessage({ type: 'progress', progress: pct })
    }
    return
  }
  if (typeof info.progress === 'number') {
    const pct = Math.max(0, Math.min(99, Math.round(info.progress)))
    if (pct > maxReportedProgress) {
      maxReportedProgress = pct
      workerScope.postMessage({ type: 'progress', progress: pct })
    }
  }
}

async function loadModel(): Promise<KokoroInstance> {
  if (!ttsPromise) {
    maxReportedProgress = 0
    ttsPromise = (async () => {
      const { KokoroTTS } = await import('kokoro-js')
      return await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info: { file?: string, loaded?: number, total?: number, status?: string, progress?: number }) => {
          reportModelProgress(info)
        },
      }) as unknown as KokoroInstance
    })()
  }
  try {
    return await ttsPromise
  }
  catch (err) {
    ttsPromise = null
    throw err
  }
}

workerScope.addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data
  if (msg.type === 'init') {
    try {
      await loadModel()
      workerScope.postMessage({ type: 'ready' })
    }
    catch (err) {
      workerScope.postMessage({
        type: 'error',
        error: err instanceof Error ? err.message : 'Failed to load HD Voice model',
      })
    }
    return
  }

  if (msg.type === 'synthesize') {
    try {
      const tts = await loadModel()
      const audio = await tts.generate(msg.text, { voice: msg.voice })
      const blob = audio.toBlob()
      const buffer = await blob.arrayBuffer()
      workerScope.postMessage({ type: 'audio', id: msg.id, buffer }, [buffer])
    }
    catch (err) {
      workerScope.postMessage({
        type: 'audio-error',
        id: msg.id,
        error: err instanceof Error ? err.message : 'Synthesis failed',
      })
    }
  }
})
