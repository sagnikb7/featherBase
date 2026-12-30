<script setup lang="ts">
import { formatSerial } from '~/composables/format'

defineProps<{ serial: number }>()
</script>

<template>
  <span class="serial-badge">
    <span class="sr-only">Species number </span>{{ formatSerial(serial) }}
  </span>
</template>
