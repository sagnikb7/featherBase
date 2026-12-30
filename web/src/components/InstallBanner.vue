<script setup lang="ts">
import { usePwaInstall } from '~/composables/pwaInstall'

const { showInstallBanner, dismissInstallBanner, isIOS, installApp } = usePwaInstall()
const expanded = ref(false)
</script>

<template>
  <aside v-if="showInstallBanner" class="install-banner" aria-label="Install FeatherBase">
    <div class="install-banner-copy">
      <strong>Keep FeatherBase handy</strong>
      <p v-show="expanded" id="install-steps">
        Open Share, choose Add to Home Screen, and leave Open as Web App enabled if shown.
      </p>
    </div>
    <button
      v-if="isIOS"
      type="button"
      class="pwa-action"
      :aria-expanded="expanded"
      aria-controls="install-steps"
      @click="expanded = !expanded"
    >
      How to install
    </button>
    <button v-else type="button" class="pwa-action" @click="installApp">
      Install
    </button>
    <button type="button" class="install-dismiss" aria-label="Dismiss install suggestion" @click="dismissInstallBanner">
      <span i-ph-x aria-hidden="true" />
    </button>
  </aside>
</template>
