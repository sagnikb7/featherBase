<script setup lang="ts">
import type { ResolvedDietItem } from '~/utils/dietIcons'

defineProps<{
  items: ResolvedDietItem[]
}>()
</script>

<template>
  <div class="bird-detail-panel bird-diet">
    <h2 class="panel-title">
      Diet
    </h2>
    <div class="tag-row">
      <span
        v-for="item in items"
        :key="item.normalized"
        class="detail-tag detail-tag--diet capitalize"
        :title="item.groupLabel"
      >
        <span :class="item.icon" class="diet-tag-icon" aria-hidden="true" />
        <span>{{ item.label }}</span>
      </span>
    </div>
  </div>
</template>
