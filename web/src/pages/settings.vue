<script setup lang="ts">
import type { Theme } from '~/composables'
import { fetchDailyBird, fireUnlockConfetti, unlockMidnight, usePwaInstall } from '~/composables'
import { birdImageUrl } from '~/composables/birdImageUrl'
import { setTheme, settings } from '~/composables/settings'
import { prepareBirdCard, sharePreparedBirdCard } from '~/composables/shareCard'

const { showInstallCard, isIOS, installApp } = usePwaInstall()
const isPhone = useMediaQuery('(max-width: 640px)')
const appVersion: string = import.meta.env.VITE_APP_VERSION
const copyrightYear = new Date().getFullYear()

const themeOptions: { value: Theme, label: string, description: string, icon: string }[] = [
  { value: 'light', label: 'Light', description: 'Always use light mode', icon: 'i-ph-sun-duotone' },
  { value: 'dark', label: 'Dark', description: 'Always use dark mode', icon: 'i-ph-moon-duotone' },
  { value: 'auto', label: 'Auto', description: 'Follow system preference', icon: 'i-ph-device-mobile-duotone' },
]

const midnightOption = { value: 'midnight' as Theme, label: 'Midnight', description: 'Deep violet night', icon: 'i-ph-shooting-star-duotone' }

const spreading = ref(false)
const spreadResult = ref<'idle' | 'ready' | 'pending' | 'success' | 'error'>('idle')
let preparedDay = ''
let preparedCard: ReturnType<typeof prepareBirdCard> | undefined

const clearing = ref(false)
const cacheClearFailed = ref(false)
const cacheSize = ref<string | null>(null)

async function birdCacheKeys() {
  return (await caches.keys()).filter(key => /^featherbase-api-v\d+$/.test(key))
}

async function loadCacheSize() {
  try {
    const keys = await birdCacheKeys()
    let total = 0
    for (const key of keys) {
      const cache = await caches.open(key)
      const requests = await cache.keys()
      await Promise.all(requests.map(async (req) => {
        const resp = await cache.match(req)
        if (resp) {
          const buf = await resp.clone().arrayBuffer()
          total += buf.byteLength
        }
      }))
    }
    cacheSize.value = total === 0
      ? null
      : total < 1024 * 1024
        ? `${(total / 1024).toFixed(1)} KB`
        : `${(total / (1024 * 1024)).toFixed(1)} MB`
  }
  catch {
    // non-critical
  }
}

onMounted(() => {
  loadCacheSize()
  if (!settings.midnightUnlocked)
    getPreparedDailyCard().catch(() => {})
})

async function clearCache() {
  if (clearing.value)
    return
  clearing.value = true
  cacheClearFailed.value = false
  try {
    const keys = await birdCacheKeys()
    await Promise.all(keys.map(k => caches.delete(k)))
    await loadCacheSize()
  }
  catch {
    cacheClearFailed.value = true
  }
  finally {
    clearing.value = false
  }
}

function confirmShare() {
  unlockMidnight()
  fireUnlockConfetti()
  spreadResult.value = 'success'
}

function getPreparedDailyCard() {
  const day = new Date().toISOString().slice(0, 10)
  if (preparedCard && preparedDay === day)
    return preparedCard

  preparedDay = day
  const request = fetchDailyBird().then((bird) => {
    if (!bird)
      throw new Error('Daily bird unavailable')

    const photo = bird.meta?.images?.map(birdImageUrl).find(Boolean) ?? ''
    return prepareBirdCard(bird, photo, true)
  })
  preparedCard = request
  request.catch(() => {
    if (preparedCard === request)
      preparedCard = undefined
  })
  return request
}

async function spreadTheWord() {
  if (spreading.value)
    return
  const alreadyPrepared = spreadResult.value === 'ready'
  spreading.value = true
  spreadResult.value = 'idle'
  try {
    const card = await getPreparedDailyCard()
    // If preparation outlasts the click, the ready state provides a fresh gesture.
    const result = await sharePreparedBirdCard(card, !alreadyPrepared)
    if (result === 'ready')
      spreadResult.value = 'ready'
    else if (result !== 'cancelled')
      spreadResult.value = 'pending'
  }
  catch {
    spreadResult.value = 'error'
  }
  finally {
    spreading.value = false
  }
}
</script>

<template>
  <div class="settings-page">
    <header class="settings-hero">
      <h1 class="settings-title">
        Settings
      </h1>
    </header>

    <div class="settings-body">
      <section class="settings-section">
        <h2 class="settings-section-title">
          <div i-ph-paint-brush-duotone class="settings-section-icon" />
          Appearance
        </h2>

        <div class="theme-picker">
          <button
            v-for="opt in themeOptions"
            :key="opt.value"
            class="theme-option"
            :class="{ active: settings.theme === opt.value }"
            :aria-pressed="settings.theme === opt.value"
            @click="setTheme(opt.value)"
          >
            <div :class="opt.icon" class="theme-option-icon" />
            <span class="theme-option-label">{{ opt.label }}</span>
            <span class="theme-option-desc">{{ opt.description }}</span>
            <div class="theme-option-check">
              <div i-ph-check-bold />
            </div>
          </button>
        </div>

        <!-- No <Transition> wrapper — unplugin-vue-router devtools crashes on null vnode children -->
        <button
          v-if="settings.midnightUnlocked"
          class="theme-option theme-option--midnight"
          :class="{ 'active': settings.theme === 'midnight', 'midnight-just-unlocked': spreadResult === 'success' }"
          :aria-pressed="settings.theme === 'midnight'"
          @click="setTheme(midnightOption.value)"
        >
          <div :class="midnightOption.icon" class="theme-option-icon" />
          <div class="midnight-text">
            <span class="theme-option-label">{{ midnightOption.label }}</span>
            <span class="theme-option-desc">{{ midnightOption.description }}</span>
          </div>
          <span class="midnight-badge">✦ Unlocked</span>
          <div class="theme-option-check">
            <div i-ph-check-bold />
          </div>
        </button>
      </section>

      <!-- Hidden once midnight is unlocked -->
      <section v-if="!settings.midnightUnlocked" class="settings-section">
        <h2 class="settings-section-title">
          <div i-ph-megaphone-duotone class="settings-section-icon" />
          Community
        </h2>

        <div class="spread-card">
          <div class="spread-card-body">
            <div class="spread-icon-wrap" aria-hidden="true">
              <div i-ph-paper-plane-tilt-duotone class="spread-icon" />
            </div>
            <div class="spread-text">
              <p class="spread-title">
                Spread the Word
              </p>
              <p class="spread-desc">
                Share today’s bird to unlock <strong>Midnight</strong>.
              </p>
            </div>
          </div>

          <!-- No <Transition> — causes __vrv_devtools null vnode crash in dev -->
          <div v-if="spreadResult === 'success'" class="spread-success spread-success--animate">
            <div i-ph-shooting-star-duotone class="spread-success-icon" />
            <span>Midnight theme unlocked</span>
          </div>
          <button
            v-else-if="spreadResult === 'pending'"
            class="spread-btn spread-btn--confirm"
            @click="confirmShare"
          >
            <div i-ph-check-circle class="spread-btn-icon" />
            Did you share it? Tap to unlock
          </button>
          <button
            v-else
            class="spread-btn"
            :disabled="spreading"
            @click="spreadTheWord"
          >
            <div i-ph-paper-plane-tilt class="spread-btn-icon" />
            {{ spreading ? 'Preparing card…' : spreadResult === 'ready' ? 'Share prepared card' : 'Share Today\'s Bird' }}
          </button>
          <p v-if="spreadResult === 'error'" class="spread-feedback" role="alert">
            Couldn’t prepare today’s card. Try again.
          </p>
        </div>
      </section>

      <section v-if="showInstallCard" class="settings-section">
        <h2 class="settings-section-title">
          <div i-ph-device-mobile-duotone class="settings-section-icon" />
          Install
        </h2>
        <div class="settings-card">
          <div class="settings-row install-row">
            <div class="install-row-label">
              <div i-ph-device-mobile-camera-duotone class="install-row-icon" />
              <div>
                <p class="install-row-title">
                  Add to Home Screen
                </p>
                <p class="install-row-sub">
                  {{ isIOS ? 'Share → Add to Home Screen' : 'Open FeatherBase from your home screen' }}
                </p>
              </div>
            </div>
            <button v-if="!isIOS" class="install-pill-btn" @click="installApp">
              Install
            </button>
          </div>
        </div>
      </section>

      <section class="settings-section">
        <h2 class="settings-section-title">
          <div i-ph-hard-drives-duotone class="settings-section-icon" />
          Storage
        </h2>
        <div class="spread-card">
          <div class="spread-card-body">
            <div class="spread-icon-wrap cache-icon-wrap" aria-hidden="true">
              <div i-ph-broom-duotone class="spread-icon cache-icon" />
            </div>
            <div class="spread-text">
              <p class="spread-title">
                Saved bird data
              </p>
              <p class="spread-desc">
                Catalog records available offline.
              </p>
              <p v-if="cacheSize" class="cache-size-label">
                {{ cacheSize }} cached
              </p>
              <p v-if="cacheClearFailed" class="spread-desc" role="status">
                Could not clear saved bird data. Try again.
              </p>
            </div>
          </div>
          <button
            class="spread-btn cache-btn"
            :disabled="clearing || !cacheSize"
            @click="clearCache"
          >
            <div i-ph-arrows-clockwise class="spread-btn-icon" :class="{ 'cache-btn-spinning': clearing }" />
            {{ clearing ? 'Clearing…' : 'Clear saved data' }}
          </button>
        </div>
      </section>

      <details class="settings-about" :open="!isPhone">
        <summary class="settings-section-title">
          <span i-ph-info-duotone class="settings-section-icon" aria-hidden="true" />
          About
          <span i-ph-caret-down class="settings-about-caret" aria-hidden="true" />
        </summary>
        <div class="settings-card">
          <div class="settings-row">
            <span class="settings-row-label">App</span>
            <span class="settings-row-value">FeatherBase</span>
          </div>
          <div class="settings-row">
            <span class="settings-row-label">App version</span>
            <span class="settings-row-value">{{ appVersion }}</span>
          </div>
          <div class="settings-row">
            <span class="settings-row-label">Coverage</span>
            <span class="settings-row-value">Indian subcontinent</span>
          </div>
          <div class="settings-row">
            <span class="settings-row-label">Data source</span>
            <span class="settings-row-value">LLMs &amp; eBird</span>
          </div>
          <a
            href="https://github.com/sagnikb7/featherBase"
            target="_blank"
            rel="noopener noreferrer"
            class="settings-row settings-row-link"
          >
            <span class="settings-row-label">Source</span>
            <span class="settings-row-value settings-row-github">
              <div i-ph-github-logo class="settings-github-icon" />
              sagnikb7/featherBase
              <div i-ph-arrow-square-out class="settings-external-icon" />
            </span>
          </a>
        </div>
      </details>
    </div>
    <footer class="settings-footer">
      © 2025–{{ copyrightYear }} FeatherBase
    </footer>
  </div>
</template>
