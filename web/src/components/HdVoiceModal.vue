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
      class="hd-modal-backdrop"
      @click.self="close"
    >
      <div
        class="hd-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hd-voice-modal-title"
      >
        <div class="hd-modal-header">
          <div class="hd-modal-icon" aria-hidden="true">
            <span i-ph-waveform-duotone />
          </div>
          <h2 id="hd-voice-modal-title" class="hd-modal-title">
            Upgrade to HD Voice?
          </h2>
        </div>

        <p class="hd-modal-body">
          Download a more natural voice for reading bird guides aloud. Once saved, it works offline on this device.
        </p>

        <div class="hd-modal-meta">
          <span class="hd-modal-chip">~95 MB one-time</span>
          <span class="hd-modal-chip">Works offline</span>
          <span class="hd-modal-chip">Best on Wi-Fi</span>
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

        <div class="hd-modal-actions">
          <button
            v-if="status === 'ready'"
            type="button"
            class="hd-modal-btn hd-modal-btn--primary"
            @click="promptOpen = false"
          >
            Done
          </button>
          <button
            v-else-if="status === 'downloading'"
            type="button"
            class="hd-modal-btn hd-modal-btn--secondary"
            @click="promptOpen = false"
          >
            Download in background
          </button>
          <template v-else>
            <button
              type="button"
              class="hd-modal-btn hd-modal-btn--primary"
              @click="downloadHdVoice"
            >
              Download HD Voice
            </button>
            <button
              type="button"
              class="hd-modal-btn hd-modal-btn--secondary"
              @click="dismissPrompt"
            >
              Keep standard voice
            </button>
          </template>
        </div>

        <p v-if="status !== 'ready'" class="hd-modal-footnote">
          You can download or remove it anytime in Settings.
        </p>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.hd-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: var(--space-4);
  background: rgba(0, 0, 0, 0.52);
  backdrop-filter: blur(4px);
}

.hd-modal {
  width: min(100%, 400px);
  padding: var(--space-6);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-divider);
  background: var(--color-bg-raised);
  color: var(--color-text);
  box-shadow: var(--shadow-lg);
}

.hd-modal-header {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
}

.hd-modal-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  background: var(--color-accent-light);
  color: var(--color-accent);
  font-size: 20px;
  flex: none;
}

.hd-modal-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 600;
}

.hd-modal-body {
  margin: 0 0 var(--space-4);
  font-size: var(--text-sm);
  line-height: 1.5;
  color: var(--color-text-muted);
}

.hd-modal-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-5);
}

.hd-modal-chip {
  padding: 3px 10px;
  border-radius: var(--radius-full);
  background: var(--color-secondary);
  color: var(--color-text-muted);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
}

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

.hd-modal-actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.hd-modal-btn {
  min-height: 44px;
  padding: 0 var(--space-4);
  border-radius: var(--radius-md);
  font-family: var(--font-sans);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.hd-modal-btn--primary {
  background: var(--color-accent);
  color: var(--color-bg-raised);
  border: 0;
}

.hd-modal-btn--secondary {
  background: transparent;
  color: var(--color-text-muted);
  border: 1px solid var(--color-divider);
}

.hd-modal-footnote {
  margin: var(--space-3) 0 0;
  text-align: center;
  font-size: var(--text-xs);
  color: var(--color-text-faint);
}
</style>
