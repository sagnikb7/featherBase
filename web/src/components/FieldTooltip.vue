<script lang="ts">
const activeTooltipId = ref<string | null>(null)
let tooltipSeq = 0
</script>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  text?: string | null
  title?: string | null
  meta?: string | null
  align?: 'start' | 'end'
  placement?: 'top' | 'bottom'
}>(), {
  text: null,
  title: null,
  meta: null,
  align: 'start',
  placement: 'top',
})

const route = useRoute()
const instanceId = `field-tip-${++tooltipSeq}`
const rootEl = ref<HTMLElement | null>(null)
const canHover = useMediaQuery('(hover: hover) and (pointer: fine)')
let hoverCloseTimer: ReturnType<typeof setTimeout> | undefined

const isOpen = computed(() => Boolean(props.text && activeTooltipId.value === instanceId))

function open() {
  if (!props.text)
    return
  clearTimeout(hoverCloseTimer)
  activeTooltipId.value = instanceId
}

function close() {
  clearTimeout(hoverCloseTimer)
  if (activeTooltipId.value === instanceId)
    activeTooltipId.value = null
}

function toggle() {
  if (!props.text)
    return
  if (isOpen.value)
    close()
  else
    open()
}

function onMouseEnter() {
  if (canHover.value)
    open()
}

function onMouseLeave() {
  if (!canHover.value)
    return
  clearTimeout(hoverCloseTimer)
  hoverCloseTimer = setTimeout(close, 110)
}

function onFocusIn() {
  open()
}

function onFocusOut(event: FocusEvent) {
  if (rootEl.value && event.relatedTarget instanceof Node && rootEl.value.contains(event.relatedTarget))
    return
  close()
}

onClickOutside(rootEl, () => {
  if (isOpen.value)
    close()
})

watch(() => route.fullPath, close)

onUnmounted(() => {
  clearTimeout(hoverCloseTimer)
  if (activeTooltipId.value === instanceId)
    activeTooltipId.value = null
})

const triggerAttrs = computed(() => ({
  'aria-expanded': isOpen.value,
  'aria-describedby': isOpen.value ? instanceId : undefined,
}))
</script>

<template>
  <span
    ref="rootEl"
    class="field-tip"
    :class="[`field-tip--${align}`, `field-tip--${placement}`]"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @keydown.esc.stop="close"
  >
    <slot :open="isOpen" :toggle="toggle" :trigger-attrs="triggerAttrs" />
    <span
      v-if="text"
      v-show="isOpen"
      :id="instanceId"
      role="tooltip"
      class="field-tip-card"
    >
      <strong v-if="title" class="field-tip-title">{{ title }}</strong>
      <span class="field-tip-body">{{ text }}</span>
      <span v-if="meta" class="field-tip-meta">{{ meta }}</span>
    </span>
  </span>
</template>
