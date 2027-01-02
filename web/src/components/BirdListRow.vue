<script setup lang="ts">
import type { BirdListEntry } from '~/types/common'
import SerialBadge from '~/components/SerialBadge.vue'
import { isAviCommonsMode } from '~/composables/avicommons'
import { birdImageUrl, birdThumbUrl } from '~/composables/birdImageUrl'
import { groupColor } from '~/composables/groupColor'

const props = defineProps<{ bird: BirdListEntry }>()

const aviCommonsMode = isAviCommonsMode()
const thumbStage = ref<'local' | 'cdn' | 'failed'>('local')
const localThumbSrc = computed(() =>
  aviCommonsMode || props.bird.thumbnail ? birdThumbUrl(props.bird.serialNumber) : '',
)
const cdnThumbSrc = computed(() => {
  if (aviCommonsMode)
    return ''
  const thumb = props.bird.thumbnail
  if (!thumb)
    return ''
  return birdImageUrl({ file: thumb.file, cdn: thumb.cdn, tags: [] })
})
const thumbSrc = computed(() => {
  if (thumbStage.value === 'local')
    return localThumbSrc.value || cdnThumbSrc.value
  if (thumbStage.value === 'cdn')
    return cdnThumbSrc.value
  return ''
})

function onThumbError() {
  if (thumbStage.value === 'local' && cdnThumbSrc.value) {
    thumbStage.value = 'cdn'
    return
  }
  thumbStage.value = 'failed'
}

watch(() => props.bird.serialNumber, () => {
  thumbStage.value = 'local'
})
</script>

<template>
  <a :href="`/bird/${bird.id}`" class="bird-row">
    <div class="bird-row-thumb" aria-hidden="true">
      <img
        v-if="thumbSrc && thumbStage !== 'failed'"
        :src="thumbSrc"
        alt=""
        width="48"
        height="36"
        loading="lazy"
        decoding="async"
        fetchpriority="low"
        class="bird-row-thumb-img"
        @error="onThumbError"
      >
      <span v-else i-ph-bird class="bird-row-thumb-fallback" />
    </div>
    <div class="bird-row-info">
      <div class="bird-row-title-line">
        <SerialBadge class="bird-row-serial" :serial="bird.serialNumber" />
        <span class="bird-row-name">{{ bird.name }}</span>
      </div>
      <span class="bird-row-scientific">{{ bird.scientificName }}</span>
      <span
        v-if="bird.commonGroup"
        class="bird-row-group bird-row-group--mobile capitalize"
        :style="{ '--group-ink': groupColor(bird.commonGroup).text }"
      >{{ bird.commonGroup }}</span>
    </div>
    <span
      v-if="bird.commonGroup"
      class="bird-row-group capitalize"
      :style="{ '--group-ink': groupColor(bird.commonGroup).text }"
    >{{ bird.commonGroup }}</span>
    <span i-ph-caret-right class="bird-row-arrow" aria-hidden="true" />
  </a>
</template>
