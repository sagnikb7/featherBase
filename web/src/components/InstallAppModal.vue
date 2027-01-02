<script setup lang="ts">
import { usePwaInstall } from '~/composables/pwaInstall'

const {
  installModalOpen,
  hasNativePrompt,
  isIOS,
  isMacSafari,
  installApp,
  dismissInstallModal,
} = usePwaInstall()

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && installModalOpen.value)
    dismissInstallModal()
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="installModalOpen"
      class="app-modal-backdrop"
      @click.self="dismissInstallModal"
    >
      <div
        class="app-modal install-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-modal-title"
      >
        <div class="app-modal-header">
          <img
            src="/featherbase-mark.png"
            alt=""
            width="42"
            height="42"
            class="install-modal-mark"
          >
          <div>
            <h2 id="install-modal-title" class="app-modal-title">
              Install FeatherBase
            </h2>
            <p class="install-modal-kicker">
              Offline-ready Indian bird guide
            </p>
          </div>
        </div>

        <p class="app-modal-body">
          Keep FeatherBase on your home screen or dock for instant one-tap launch and offline species browsing in the field.
        </p>

        <div class="app-modal-meta">
          <span class="app-modal-chip">Works offline</span>
          <span class="app-modal-chip">Instant launch</span>
          <span class="app-modal-chip">No app store</span>
        </div>

        <ol v-if="!hasNativePrompt && (isIOS || isMacSafari)" class="install-modal-steps">
          <li v-if="isIOS">
            Tap <strong>Share</strong> in your Safari toolbar, then choose <strong>Add to Home Screen</strong>.
          </li>
          <li v-else>
            Open <strong>File</strong> in the Safari menu bar, then choose <strong>Add to Dock…</strong>
          </li>
        </ol>

        <div class="app-modal-actions">
          <button
            v-if="hasNativePrompt"
            type="button"
            class="app-modal-btn app-modal-btn--primary"
            @click="installApp"
          >
            Install app
          </button>
          <button
            v-else
            type="button"
            class="app-modal-btn app-modal-btn--primary"
            @click="dismissInstallModal"
          >
            Got it
          </button>
          <button
            v-if="hasNativePrompt"
            type="button"
            class="app-modal-btn app-modal-btn--secondary"
            @click="dismissInstallModal"
          >
            Not now
          </button>
        </div>

        <p class="app-modal-footnote">
          You can also install anytime from Settings.
        </p>
      </div>
    </div>
  </Teleport>
</template>
