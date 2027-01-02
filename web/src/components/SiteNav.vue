<script setup lang="ts">
import BirdSearch from '~/components/BirdSearch.vue'

const route = useRoute()

const isBirds = computed(() => route.path === '/' || route.path.startsWith('/bird/'))
const isSettings = computed(() => route.path === '/settings')
const isPhone = useMediaQuery('(max-width: 640px)')
const isDesktop = useMediaQuery('(min-width: 1024px)')
const menuOpen = ref(false)
const nav = ref<HTMLElement | null>(null)
const menuButton = ref<HTMLButtonElement | null>(null)
const { y } = useWindowScroll()
const tucked = ref(false)
let scrollAnchor = 0

watch([() => route.path, isPhone], () => {
  tucked.value = false
  scrollAnchor = y.value
})

function closeMenu() {
  menuOpen.value = false
}

watch([() => route.path, isDesktop], closeMenu)
onClickOutside(nav, closeMenu)

function closeMenuOnEscape() {
  if (!menuOpen.value)
    return
  closeMenu()
  menuButton.value?.focus()
}

function closeMenuOnFocusLeave(event: FocusEvent) {
  if (!(event.relatedTarget instanceof Node) || !nav.value?.contains(event.relatedTarget))
    closeMenu()
}

watch(y, (position) => {
  if (!isPhone.value)
    return
  const nearEnd = position >= document.documentElement.scrollHeight - window.innerHeight - 8
  if (position <= 48 || nearEnd) {
    tucked.value = false
    scrollAnchor = position
    return
  }
  const distance = position - scrollAnchor
  if (tucked.value ? distance <= -16 : distance >= 32) {
    tucked.value = !tucked.value
    scrollAnchor = position
  }
  else {
    scrollAnchor = tucked.value ? Math.max(scrollAnchor, position) : Math.min(scrollAnchor, position)
  }
})
</script>

<template>
  <nav
    ref="nav"
    class="site-nav"
    :class="{ 'site-nav--tucked': tucked }"
    aria-label="Primary"
    @keydown.esc="closeMenuOnEscape"
    @focusout="closeMenuOnFocusLeave"
    @click.self="closeMenu"
  >
    <RouterLink to="/" class="desktop-brand" @click="closeMenu">
      <img src="/featherbase-mark.png" width="36" height="36" alt="">
      <span class="desktop-brand-name">featherBase</span>
    </RouterLink>

    <div class="site-nav-actions">
      <BirdSearch v-if="isDesktop" class="site-nav-search" @focusin="closeMenu" />

      <button
        ref="menuButton"
        class="desktop-menu-toggle"
        type="button"
        aria-label="Navigation menu"
        aria-controls="primary-links"
        :aria-expanded="menuOpen"
        @click="menuOpen = !menuOpen"
      >
        <span i-ph-dots-three-bold aria-hidden="true" />
      </button>
    </div>

    <div id="primary-links" class="site-nav-links" :class="{ 'site-nav-links--open': menuOpen }">
      <RouterLink
        to="/"
        class="site-nav-item"
        :class="{ active: isBirds }"
        @click="closeMenu"
      >
        <div class="site-nav-icon-wrap" aria-hidden="true">
          <div i-ph-bird-duotone class="site-nav-icon" />
        </div>
        <span class="site-nav-label">Birds</span>
      </RouterLink>

      <RouterLink
        to="/settings"
        class="site-nav-item"
        :class="{ active: isSettings }"
        @click="closeMenu"
      >
        <div class="site-nav-icon-wrap" aria-hidden="true">
          <div i-ph-gear-duotone class="site-nav-icon" />
        </div>
        <span class="site-nav-label">Settings</span>
      </RouterLink>
    </div>
  </nav>
</template>
