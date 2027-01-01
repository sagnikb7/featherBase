<script setup lang="ts">
import AppToast from '~/components/AppToast.vue'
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
      <RouterView v-slot="{ Component, route }">
        <Transition name="page" mode="out-in">
          <component :is="Component" v-if="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </div>
    <AppToast />
  </main>
</template>
