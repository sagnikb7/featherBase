<script setup lang="ts">
const route = useRoute()

const isBirds = computed(() => route.path === '/' || route.path.startsWith('/bird/'))
const isSettings = computed(() => route.path === '/settings')
</script>

<template>
  <nav class="site-nav" aria-label="Primary">
    <RouterLink
      to="/"
      class="site-nav-item"
      :class="{ active: isBirds }"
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
    >
      <div class="site-nav-icon-wrap" aria-hidden="true">
        <div i-ph-gear-duotone class="site-nav-icon" />
      </div>
      <span class="site-nav-label">Settings</span>
    </RouterLink>
  </nav>
</template>
