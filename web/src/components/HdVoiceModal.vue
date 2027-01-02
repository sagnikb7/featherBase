<script setup lang="ts">
import { useHdVoice } from '~/composables/hdVoice'

const {
  promptOpen,
  status,
  progress,
  errorMessage,
  downloadHdVoice,
  dismissPrompt,
} = useHdVoice()

function close() {
  if (status.value === 'downloading') {
    promptOpen.value = false
    return
  }
  dismissPrompt()
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && promptOpen.value)
    close()
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="promptOpen"
      class="app-modal-backdrop"
      @click.self="close"
    >
      <div
        class="app-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hd-voice-modal-title"
      >
        <div class="app-modal-header">
          <div class="app-modal-icon" aria-hidden="true">
            <span i-ph-waveform-duotone />
          </div>
          <h2 id="hd-voice-modal-title" class="app-modal-title">
            Upgrade to HD Voice?
          </h2>
        </div>

        <p class="app-modal-body">
          Download a more natural voice for reading bird guides aloud. Once saved, it works offline on this device.
        </p>

        <div class="app-modal-meta">
          <span class="app-modal-chip">~95 MB one-time</span>
          <span class="app-modal-chip">Works offline</span>
          <span class="app-modal-chip">Best on Wi-Fi</span>
        </div>

        <div v-if="status === 'downloading'" class="hd-modal-progress" role="status">
          <div class="hd-modal-progress-bar">
            <div class="hd-modal-progress-fill" :style="{ width: `${progress}%` }" />
          </div>
          <span class="hd-modal-progress-label">Downloading… {{ progress }}%</span>
        </div>

        <div v-else-if="status === 'ready'" class="hd-modal-ready" role="status">
          <span i-ph-check-circle-fill aria-hidden="true" />
          <span>HD Voice is ready! Tap Listen to try it.</span>
        </div>

        <p v-else-if="status === 'error' && errorMessage" class="hd-modal-error" role="status">
          {{ errorMessage }}
        </p>

        <div class="app-modal-actions">
          <button
            v-if="status === 'ready'"
            type="button"
            class="app-modal-btn app-modal-btn--primary"
            @click="promptOpen = false"
          >
            Done
          </button>
          <button
            v-else-if="status === 'downloading'"
            type="button"
            class="app-modal-btn app-modal-btn--secondary"
            @click="promptOpen = false"
          >
            Download in background
          </button>
          <template v-else>
            <button
              type="button"
              class="app-modal-btn app-modal-btn--primary"
              @click="downloadHdVoice"
            >
              Download HD Voice
            </button>
            <button
              type="button"
              class="app-modal-btn app-modal-btn--secondary"
              @click="dismissPrompt"
            >
              Keep standard voice
            </button>
          </template>
        </div>

        <p v-if="status !== 'ready'" class="app-modal-footnote">
          You can download or remove it anytime in Settings.
        </p>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.hd-modal-progress {
  margin-bottom: var(--space-4);
}

.hd-modal-progress-bar {
  height: 8px;
  border-radius: var(--radius-full);
  background: var(--color-bg-muted);
  overflow: hidden;
  margin-bottom: var(--space-2);
}

.hd-modal-progress-fill {
  height: 100%;
  background: var(--color-accent);
  transition: width 180ms ease;
}

.hd-modal-progress-label {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.hd-modal-ready {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
  font-size: var(--text-sm);
  color: var(--color-accent);
}

.hd-modal-error {
  margin: 0 0 var(--space-4);
  font-size: var(--text-xs);
  color: var(--color-danger-text);
}
</style>
