<script setup lang="ts">
import AppToast from '~/components/AppToast.vue'
import InstallAppModal from '~/components/InstallAppModal.vue'
import SiteNav from '~/components/SiteNav.vue'
import { useNetworkStatus } from '~/composables'
import { recordInstallExploration } from '~/composables/pwaInstall'
import { usePwaUpdate } from '~/composables/pwaUpdate'

const route = useRoute()
const { updateAvailable, applyUpdate } = usePwaUpdate()
const { isOffline } = useNetworkStatus()

const SESSION_VIEWS_KEY = 'featherbase-session-views'
let initialRouteSeen = false

function bumpSessionViews(): number {
  try {
    const next = Number(sessionStorage.getItem(SESSION_VIEWS_KEY) ?? 0) + 1
    sessionStorage.setItem(SESSION_VIEWS_KEY, String(next))
    return next
  }
  catch {
    return 1
  }
}

watch(() => route.fullPath, () => {
  const views = bumpSessionViews()
  if (!initialRouteSeen) {
    initialRouteSeen = true
    if (views >= 2)
      recordInstallExploration(900)
    return
  }
  recordInstallExploration(900)
}, { immediate: true })

function onExploreScroll() {
  if (window.scrollY > 200) {
    window.removeEventListener('scroll', onExploreScroll)
    recordInstallExploration(700)
  }
}

onMounted(() => {
  window.addEventListener('scroll', onExploreScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', onExploreScroll)
})
</script>

<template>
  <main class="app-shell">
    <div class="app-chrome">
      <Transition name="offline-banner">
        <div v-if="isOffline" class="offline-banner" role="status" aria-live="polite">
          <div i-ph-wifi-slash class="offline-icon" />
          <span>No connection · showing cached data</span>
        </div>
      </Transition>
      <div v-if="updateAvailable && !isOffline" class="update-banner">
        <span i-ph-arrows-clockwise class="update-icon" aria-hidden="true" />
        <span role="status">Update ready</span>
        <button type="button" class="update-action pwa-action" @click="applyUpdate">
          Reload app
        </button>
      </div>
      <SiteNav />
    </div>
    <div class="app-content">
      <RouterView v-slot="{ Component, route: currentRoute }">
        <Transition name="page" mode="out-in">
          <component :is="Component" v-if="Component" :key="currentRoute.path" />
        </Transition>
      </RouterView>
    </div>
    <InstallAppModal />
    <AppToast />
  </main>
</template>
