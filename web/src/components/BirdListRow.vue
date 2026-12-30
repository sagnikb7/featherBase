<script setup lang="ts">
import type { BirdListEntry } from '~/types/common'
import { formatSerial } from '~/composables/format'
import { groupColor } from '~/composables/groupColor'

defineProps<{ bird: BirdListEntry }>()
</script>

<template>
  <a :href="`/bird/${bird.id}`" class="bird-row">
    <div class="bird-row-info">
      <span class="bird-row-name">{{ bird.name }}</span>
      <span class="bird-row-scientific">
        <span class="bird-row-serial">{{ formatSerial(bird.serialNumber) }}</span>
        · {{ bird.scientificName }}
      </span>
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
