<script setup lang="ts">
import type { Theme } from '~/composables'
import BirdCardShareOptions from '~/components/BirdCardShareOptions.vue'
import { fetchDailyBird, fireUnlockConfetti, unlockMidnight, usePwaInstall } from '~/composables'
import { isAviCommonsMode } from '~/composables/avicommons'
import { birdImageUrl } from '~/composables/birdImageUrl'
import { useHdVoice } from '~/composables/hdVoice'
import { setTheme, settings } from '~/composables/settings'
import { showToast } from '~/composables/toast'
import type { PreparedBirdCard } from '~/composables/shareCard'
import { prepareBirdCard, sharePreparedBirdCard } from '~/composables/shareCard'

const { showInstallCard, hasNativePrompt, isIOS, isMacSafari, installApp } = usePwaInstall()
const hdVoice = useHdVoice()
const appVersion: string = import.meta.env.VITE_APP_VERSION
const copyrightYear = new Date().getFullYear()
const dataSourcesLabel = isAviCommonsMode()
  ? 'AviCommons, Wikipedia & LLMs'
  : 'Wikipedia & LLMs'

const themeOptions: { value: Theme, label: string, description: string, icon: string }[] = [
  { value: 'light', label: 'Light', description: 'Always use light mode', icon: 'i-ph-sun-duotone' },
  { value: 'dark', label: 'Dark', description: 'Always use dark mode', icon: 'i-ph-moon-duotone' },
  { value: 'auto', label: 'Auto', description: 'Follow system preference', icon: 'i-ph-device-mobile-duotone' },
]

const midnightOption = { value: 'midnight' as Theme, label: 'Midnight', description: 'Deep violet night', icon: 'i-ph-shooting-star-duotone' }

const spreading = ref(false)
const spreadResult = ref<'idle' | 'ready' | 'pending' | 'success' | 'error'>('idle')
const shareFollowUp = shallowRef<{ card: PreparedBirdCard, manual: boolean }>()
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
  hdVoice.verifyCachePresence()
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
    showToast('Offline catalog cleared.', 'success')
  }
  catch {
    cacheClearFailed.value = true
    showToast('Couldn’t clear offline data. Try again.', 'error')
  }
  finally {
    clearing.value = false
  }
}

function confirmShare() {
  unlockMidnight()
  fireUnlockConfetti()
  spreadResult.value = 'success'
  showToast('Midnight theme unlocked.', 'success')
}

function getPreparedDailyCard() {
  const day = new Date().toISOString().slice(0, 10)
  if (preparedCard && preparedDay === day)
    return preparedCard

  preparedDay = day
  const request = fetchDailyBird().then((bird) => {
    if (!bird)
      throw new Error('Daily bird unavailable')

    const photo = isAviCommonsMode()
      ? birdImageUrl({ file: null }, bird.serialNumber)
      : (bird.meta?.images?.map(img => birdImageUrl(img, bird.serialNumber)).find(Boolean) ?? '')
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
  spreading.value = true
  spreadResult.value = 'idle'
  shareFollowUp.value = undefined
  try {
    const card = await getPreparedDailyCard()
    // If preparation outlasts the click, the ready state provides a fresh gesture.
    const result = await sharePreparedBirdCard(card)
    if (result === 'ready') {
      spreadResult.value = 'ready'
    }
    else {
      shareFollowUp.value = { card, manual: result === 'manual' }
      if (result !== 'cancelled')
        spreadResult.value = 'pending'
    }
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
      <div class="settings-hero-copy">
        <h1 class="settings-title">
          Settings
        </h1>
        <p class="settings-hero-subtitle">
          Appearance, offline access, and guide info.
        </p>
      </div>
    </header>

    <div class="settings-body">
      <div class="settings-col">
        <section class="settings-section">
          <h2 class="settings-section-title">
            Appearance
          </h2>

          <div class="theme-panel">
            <div class="theme-picker">
              <button
                v-for="opt in themeOptions"
                :key="opt.value"
                class="theme-option"
                :aria-pressed="settings.theme === opt.value"
                @click="setTheme(opt.value)"
              >
                <div class="theme-option-head">
                  <div :class="opt.icon" class="theme-option-icon" />
                  <span class="theme-option-label">{{ opt.label }}</span>
                </div>
                <span class="theme-option-desc">{{ opt.description }}</span>
              </button>
            </div>

            <!-- No <Transition> wrapper — unplugin-vue-router devtools crashes on null vnode children -->
            <button
              v-if="settings.midnightUnlocked"
              class="theme-option theme-option--midnight"
              :class="{ 'midnight-just-unlocked': spreadResult === 'success' }"
              :aria-pressed="settings.theme === 'midnight'"
              @click="setTheme(midnightOption.value)"
            >
              <div :class="midnightOption.icon" class="theme-option-icon" />
              <div class="midnight-text">
                <span class="theme-option-label">{{ midnightOption.label }}</span>
                <span class="theme-option-desc">{{ midnightOption.description }}</span>
              </div>
              <span class="midnight-badge">✦ Unlocked</span>
            </button>
          </div>
        </section>

        <!-- Hidden once midnight is unlocked -->
        <section v-if="!settings.midnightUnlocked" class="settings-section">
          <h2 class="settings-section-title">
            Community
          </h2>

          <div class="spread-card">
            <div class="spread-card-body">
              <div class="spread-icon-wrap" aria-hidden="true">
                <div i-ph-paper-plane-tilt-duotone class="spread-icon" />
              </div>
              <div class="spread-text">
                <p class="spread-title">
                  Bird of the Day
                </p>
                <p class="spread-desc">
                  Share it to unlock <strong>Midnight</strong>.
                </p>
              </div>
              <button
                type="button"
                class="settings-card-action"
                :disabled="spreading"
                :aria-label="spreading ? 'Preparing card' : 'Share today’s bird'"
                title="Share today’s bird"
                @click="spreadTheWord"
              >
                <span v-if="spreading" class="app-spinner" aria-hidden="true" />
                <span v-else i-ph-export-bold aria-hidden="true" />
              </button>
            </div>

            <p v-if="spreadResult === 'ready'" class="settings-card-note" role="status">
              Card ready. Tap Share again.
            </p>
            <div v-if="spreadResult === 'pending'" class="settings-card-note">
              <button type="button" class="share-text-action" @click="confirmShare">
                I shared it · Unlock Midnight
              </button>
            </div>
            <div v-if="shareFollowUp" class="settings-card-note">
              <BirdCardShareOptions v-bind="shareFollowUp" />
            </div>
            <p v-if="spreadResult === 'error'" class="spread-feedback" role="alert">
              Couldn’t prepare today’s card. Try again.
            </p>
          </div>
        </section>

        <section class="settings-section">
          <h2 class="settings-section-title">
            Storage
          </h2>
          <div class="spread-card storage-card">
            <div class="spread-card-body storage-row">
              <div class="spread-icon-wrap cache-icon-wrap" aria-hidden="true">
                <div i-ph-broom-duotone class="spread-icon cache-icon" />
              </div>
              <div class="spread-text">
                <p class="spread-title">
                  Offline catalog
                </p>
                <p class="spread-desc">
                  Saved species for offline browsing.<span v-if="cacheSize" class="cache-size-inline"> · {{ cacheSize }}</span>
                </p>
                <p v-if="cacheClearFailed" class="spread-desc" role="status">
                  Couldn’t clear offline data. Try again.
                </p>
              </div>
              <button
                type="button"
                class="settings-card-action"
                :aria-label="clearing ? 'Clearing offline data' : 'Clear offline data'"
                title="Clear offline data"
                :disabled="clearing || !cacheSize"
                @click="clearCache"
              >
                <span v-if="clearing" class="app-spinner" aria-hidden="true" />
                <span v-else i-ph-trash-bold aria-hidden="true" />
              </button>
            </div>
            <div v-if="hdVoice.supported" class="spread-card-body storage-row">
              <div class="spread-icon-wrap cache-icon-wrap" aria-hidden="true">
                <div i-ph-waveform-duotone class="spread-icon cache-icon" />
              </div>
              <div class="spread-text">
                <p class="spread-title">
                  HD Voice
                </p>
                <p class="spread-desc">
                  A more natural voice for reading bird guides aloud. Works offline after a one-time download.
                </p>
                <template v-if="hdVoice.status.value === 'downloading'">
                  <p class="cache-size-label" role="status">
                    Downloading… {{ hdVoice.progress.value }}%
                  </p>
                  <div class="hd-settings-progress" aria-hidden="true">
                    <div class="hd-settings-progress-fill" :style="{ width: `${hdVoice.progress.value}%` }" />
                  </div>
                </template>
                <p v-else-if="hdVoice.downloaded.value" class="cache-size-label">
                  {{ hdVoice.enabled.value ? 'Ready for offline use' : 'Downloaded · Off' }}
                </p>
                <p v-else-if="hdVoice.status.value === 'error' && hdVoice.errorMessage.value" class="spread-desc" role="status">
                  {{ hdVoice.errorMessage.value }}
                </p>
                <p v-else class="cache-size-label">
                  ~95 MB one-time
                </p>
              </div>
              <div class="hd-voice-actions">
                <button
                  v-if="!hdVoice.downloaded.value"
                  type="button"
                  class="settings-card-action"
                  :aria-label="hdVoice.status.value === 'downloading' ? `Downloading HD Voice, ${hdVoice.progress.value}%` : 'Download HD Voice'"
                  :title="hdVoice.status.value === 'downloading' ? `Downloading… ${hdVoice.progress.value}%` : 'Download HD Voice'"
                  :disabled="hdVoice.status.value === 'downloading'"
                  @click="hdVoice.downloadHdVoice"
                >
                  <span v-if="hdVoice.status.value === 'downloading'" class="app-spinner" aria-hidden="true" />
                  <span v-else i-ph-download-simple-bold aria-hidden="true" />
                </button>
                <template v-else>
                  <button
                    type="button"
                    class="settings-card-action"
                    :aria-label="hdVoice.enabled.value ? 'Turn off HD Voice' : 'Turn on HD Voice'"
                    :title="hdVoice.enabled.value ? 'Turn off HD Voice' : 'Turn on HD Voice'"
                    :aria-pressed="hdVoice.enabled.value"
                    @click="hdVoice.setHdVoiceEnabled(!hdVoice.enabled.value)"
                  >
                    <span v-if="hdVoice.enabled.value" i-ph-speaker-high-bold aria-hidden="true" />
                    <span v-else i-ph-speaker-slash-bold aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    class="settings-card-action"
                    aria-label="Remove HD Voice"
                    title="Remove HD Voice"
                    @click="hdVoice.removeHdVoice"
                  >
                    <span i-ph-trash-bold aria-hidden="true" />
                  </button>
                </template>
              </div>
            </div>
          </div>
        </section>

        <section v-if="showInstallCard" class="settings-section">
          <h2 class="settings-section-title">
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
                    {{ isIOS ? 'Share → Add to Home Screen' : isMacSafari ? 'File → Add to Dock…' : 'Open FeatherBase from your home screen' }}
                  </p>
                </div>
              </div>
              <button v-if="hasNativePrompt" class="install-pill-btn" @click="installApp">
                Install
              </button>
            </div>
          </div>
        </section>
      </div>

      <div class="settings-col">
        <section class="settings-section" aria-labelledby="settings-about-title">
          <h2 id="settings-about-title" class="settings-section-title">
            About
          </h2>
          <div class="settings-card">
            <p class="settings-about-copy">
              FeatherBase is an offline-ready field guide to the birds of the Indian subcontinent.
            </p>
            <div class="settings-row settings-row--desktop-only">
              <span class="settings-row-label">App</span>
              <span class="settings-row-value">FeatherBase</span>
            </div>
            <div class="settings-row">
              <span class="settings-row-label">App version</span>
              <span class="settings-row-value settings-row-mono">{{ appVersion }}</span>
            </div>
            <div class="settings-row">
              <span class="settings-row-label">Data sources</span>
              <span class="settings-row-value">{{ dataSourcesLabel }}</span>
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
                <div i-ph-arrow-up-right class="settings-external-icon" />
              </span>
            </a>
          </div>
        </section>
      </div>
    </div>
    <footer class="settings-footer">
      © 2025–{{ copyrightYear }} FeatherBase
    </footer>
  </div>
</template>
