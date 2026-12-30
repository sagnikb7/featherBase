<script setup lang="ts">
import type { BirdNavigationStatus } from '~/composables/birdDetail'

const props = defineProps<{ status: BirdNavigationStatus }>()
const emit = defineEmits<{ continue: [] }>()
const pulled = ref(false)
let start: Touch | undefined

function atPageEnd() {
  const scroller = document.scrollingElement
  return Boolean(scroller && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 8)
}

function isNextSwipe(end: Touch) {
  if (!start || start.identifier !== end.identifier)
    return false
  const up = start.clientY - end.clientY
  return up >= 52 && up > Math.abs(end.clientX - start.clientX) * 1.5
}

function clearGesture() {
  start = undefined
  pulled.value = false
}

useEventListener(window, 'touchstart', (event) => {
  clearGesture()
  if (props.status === 'ready' && event.touches.length === 1 && atPageEnd())
    start = event.touches[0]
}, { passive: true })

useEventListener(window, 'touchmove', (event) => {
  if (start)
    pulled.value = event.touches.length === 1 && isNextSwipe(event.touches[0])
}, { passive: true })

useEventListener(window, 'touchend', (event) => {
  const shouldContinue = start && event.changedTouches.length === 1 && isNextSwipe(event.changedTouches[0])
  clearGesture()
  if (shouldContinue && atPageEnd())
    emit('continue')
}, { passive: true })

useEventListener(window, 'touchcancel', clearGesture, { passive: true })
</script>

<template>
  <footer class="next-species-footer">
    <button
      v-if="status === 'ready'"
      class="next-species-button"
      :class="{ 'next-species-button--pulled': pulled }"
      type="button"
      aria-label="Open next species"
      @click="emit('continue')"
    >
      <span i-ph-arrow-up-bold class="next-species-icon" aria-hidden="true" />
      <span>{{ pulled ? 'Release for next species' : 'Swipe up again for next species' }}</span>
    </button>
    <template v-else>
      <p class="next-species-status" role="status">
        <template v-if="status === 'loading'">
          Loading next species…
        </template>
        <template v-else-if="status === 'end'">
          You’ve reached the end of the catalog.
        </template>
        <template v-else>
          Couldn’t load the next species.
        </template>
      </p>
      <button v-if="status === 'error'" class="next-species-button" type="button" @click="emit('continue')">
        Try again
      </button>
    </template>
  </footer>
</template>
