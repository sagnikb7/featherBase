<script setup lang="ts">
import { useNetworkStatus } from '~/composables'
import { usePwaUpdate } from '~/composables/pwaUpdate'
import { useToast } from '~/composables/toast'

const { toasts, dismissToast } = useToast()
const { isOffline } = useNetworkStatus()
const { updateAvailable, updateDismissed, applyUpdate, dismissUpdate } = usePwaUpdate()

function iconFor(tone: string) {
  if (tone === 'success')
    return 'i-ph-check-circle-fill'
  if (tone === 'error')
    return 'i-ph-warning-circle-fill'
  return 'i-ph-info-fill'
}
</script>

<template>
  <Teleport to="body">
    <div class="toast-region" aria-live="polite" aria-atomic="false">
      <div
        v-if="updateAvailable && !updateDismissed && !isOffline"
        class="app-toast app-toast--update"
        role="status"
      >
        <span i-ph-arrows-clockwise class="app-toast-icon" aria-hidden="true" />
        <span class="app-toast-message">Update available</span>
        <button type="button" class="app-toast-action" @click="applyUpdate">
          Reload
        </button>
        <button
          type="button"
          class="app-toast-close"
          aria-label="Dismiss update notification"
          @click="dismissUpdate"
        >
          <span i-ph-x-bold aria-hidden="true" />
        </button>
      </div>
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="app-toast"
        :class="`app-toast--${toast.tone}`"
        role="status"
      >
        <span :class="iconFor(toast.tone)" class="app-toast-icon" aria-hidden="true" />
        <span class="app-toast-message">{{ toast.message }}</span>
        <button
          type="button"
          class="app-toast-close"
          aria-label="Dismiss notification"
          @click="dismissToast(toast.id)"
        >
          <span i-ph-x-bold aria-hidden="true" />
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-region {
  position: fixed;
  z-index: 140;
  left: 50%;
  bottom: calc(
    var(--bottom-tab-height, 64px) + env(safe-area-inset-bottom, 0px) +
      var(--space-3)
  );
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: min(calc(100% - var(--space-6)), 380px);
  pointer-events: none;
}

@media (min-width: 1024px) {
  .toast-region {
    left: auto;
    right: var(--space-6);
    bottom: var(--space-6);
    transform: none;
  }
}

.app-toast {
  pointer-events: auto;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-2);
  padding: 10px 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-divider);
  background: var(--color-bg-raised);
  color: var(--color-text);
  box-shadow: var(--shadow-lg);
  font-family: var(--font-sans);
  font-size: var(--text-xs);
  font-weight: 500;
  line-height: 1.35;
}

.app-toast--update {
  grid-template-columns: auto minmax(0, 1fr) auto auto;
}

.app-toast-action {
  min-height: 28px;
  padding: 2px 10px;
  border-radius: var(--radius-full);
  background: var(--color-accent-light);
  color: var(--color-accent);
  font-family: var(--font-sans);
  font-size: var(--text-xs);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.app-toast-action:hover {
  background: var(--color-bg-muted);
}

.app-toast-icon {
  font-size: 16px;
  color: var(--color-accent);
  flex: none;
}

.app-toast--error {
  border-color: color-mix(
    in srgb,
    var(--color-danger-text) 35%,
    var(--color-divider)
  );
}

.app-toast--error .app-toast-icon {
  color: var(--color-danger-text);
}

.app-toast-message {
  min-width: 0;
}

.app-toast-close {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-sm);
  color: var(--color-text-muted);
  font-size: 12px;
  cursor: pointer;
}

.app-toast-close:hover {
  background: var(--color-bg-muted);
  color: var(--color-text);
}
</style>
