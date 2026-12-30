<script setup lang="ts">
import type { PreparedBirdCard } from '~/composables/shareCard'
import { birdCardCaption, saveBirdCard } from '~/composables/shareCard'

const props = defineProps<{ card: PreparedBirdCard, manual: boolean }>()
const copyState = ref<'idle' | 'copied' | 'select'>('idle')

async function copyCaption() {
  try {
    await navigator.clipboard.writeText(birdCardCaption(props.card))
    copyState.value = 'copied'
  }
  catch {
    copyState.value = 'select'
  }
}
</script>

<template>
  <div class="card-share-options">
    <p v-if="manual" class="card-share-help">
      Save the card and paste the caption in WhatsApp.
    </p>
    <div class="card-share-actions">
      <button type="button" class="share-text-action" @click="saveBirdCard(card)">
        Save card image
      </button>
      <button type="button" class="share-text-action" @click="copyCaption">
        Copy caption
      </button>
      <span v-if="copyState === 'copied'" class="card-share-help" role="status">Caption copied</span>
    </div>
    <textarea
      v-if="copyState === 'select'"
      class="card-share-caption"
      aria-label="Card caption and species link"
      readonly
      rows="3"
      :value="birdCardCaption(card)"
    />
  </div>
</template>

<style scoped>
.card-share-help {
  margin: 0;
  color: var(--color-text-faint);
  font-size: var(--text-xs);
}

.card-share-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-4);
}

.card-share-caption {
  width: 100%;
  padding: var(--space-2);
  border: 1px solid var(--color-input-border);
  border-radius: var(--radius-sm);
  background: var(--color-bg-input);
  color: var(--color-text);
  font-size: var(--text-xs);
}
</style>
