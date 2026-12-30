<script setup lang="ts">
import SiteNav from '~/components/SiteNav.vue'
import { useNetworkStatus } from '~/composables'
import { usePwaUpdate } from '~/composables/pwaUpdate'

const { updateAvailable, applyUpdate } = usePwaUpdate()
const { isOffline } = useNetworkStatus()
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
      <div v-if="updateAvailable && !isOffline" class="update-banner" role="status">
        <span>FeatherBase update ready</span>
        <button type="button" class="pwa-action" @click="applyUpdate">
          Reload
        </button>
      </div>
      <SiteNav />
    </div>
    <div class="app-content">
      <RouterView v-slot="{ Component, route }">
        <Transition name="page" mode="out-in">
          <component :is="Component" v-if="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </div>
  </main>
</template>
