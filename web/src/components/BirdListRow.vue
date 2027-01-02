<script setup lang="ts">
import type { BirdListEntry } from '~/types/common'
import SerialBadge from '~/components/SerialBadge.vue'
import { birdImageUrl } from '~/composables/birdImageUrl'
import { groupColor } from '~/composables/groupColor'

const props = defineProps<{ bird: BirdListEntry }>()

const imgFailed = ref(false)
const thumbSrc = computed(() => {
  const thumb = props.bird.thumbnail
  if (!thumb)
    return ''
  return birdImageUrl({ file: thumb.file, cdn: thumb.cdn, tags: [] })
})

watch(thumbSrc, () => {
  imgFailed.value = false
})
</script>

<template>
  <a :href="`/bird/${bird.id}`" class="bird-row">
    <div class="bird-row-thumb" aria-hidden="true">
      <img
        v-if="thumbSrc && !imgFailed"
        :src="thumbSrc"
        alt=""
        width="48"
        height="36"
        loading="lazy"
        decoding="async"
        fetchpriority="low"
        class="bird-row-thumb-img"
        @error="imgFailed = true"
      >
      <span v-else i-ph-bird class="bird-row-thumb-fallback" />
    </div>
    <div class="bird-row-info">
      <div class="bird-row-title-line">
        <span class="bird-row-name">{{ bird.name }}</span>
        <SerialBadge class="bird-row-serial" :serial="bird.serialNumber" />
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
