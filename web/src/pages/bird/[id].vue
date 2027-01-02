<script setup lang="ts">
import type { BirdDirection, BirdNavigationStatus } from '~/composables/birdDetail'
import type { Bird, Image } from '~/types/common'
import { getRarity, groupColor, isBotd, useIucnStatus } from '~/composables'
import BirdCardShareOptions from '~/components/BirdCardShareOptions.vue'
import BirdDietPanel from '~/components/BirdDietPanel.vue'
import BirdImage from '~/components/BirdImage.vue'
import BirdV3Monograph from '~/components/BirdV3Monograph.vue'
import FieldTooltip from '~/components/FieldTooltip.vue'
import HdVoiceModal from '~/components/HdVoiceModal.vue'
import SerialBadge from '~/components/SerialBadge.vue'
import { birdLocationLinks, fetchBirdDetail, prepareAdjacentBird, resolveBirdNeighbors, takePreparedBird } from '~/composables/birdDetail'
import { getAviCommonsAttribution, getAviCommonsImageUrl, isAviCommonsMode } from '~/composables/avicommons'
import { birdImageUrl } from '~/composables/birdImageUrl'
import { formatBirdSize, formatBirdWeight, formatBirdWingspan, formatSerial } from '~/composables/format'
import { RARITY_TINT_PERCENT } from '~/composables/rarity'
import { resolveDietItem } from '~/utils/dietIcons'
import { getMovementTooltip, getRangeSizeTooltip, getSeasonalityTooltip } from '~/utils/birdFieldTooltips'
import { getPlumageSwatches } from '~/utils/plumageColors'
import { formatNarrationText, useSpeech } from '~/composables/speech'
import { showToast } from '~/composables/toast'
import type { PreparedBirdCard } from '~/composables/shareCard'
import { prepareBirdCard, sharePreparedBirdCard } from '~/composables/shareCard'
import {
  isV3PipelineBird,
  resolveArchivalNotice,
  resolveV3Locations,
  resolveV3MovementFacts,
} from '~/composables/v3Bird'

const route = useRoute()
const router = useRouter()
const isPhone = useMediaQuery('(max-width: 640px)')
const routeBirdId = computed(() => {
  const match = route.path.match(/^\/bird\/(\d+)$/)
  return match ? Number.parseInt(match[1], 10) : Number.NaN
})
const preparedBird = takePreparedBird(routeBirdId.value)
const pageRequest = new AbortController()
const navigationStatus = reactive<Record<BirdDirection, BirdNavigationStatus>>({ [-1]: 'ready', 1: 'ready' })
const changingSpecies = computed(() => navigationStatus[-1] === 'loading' || navigationStatus[1] === 'loading')
const galleryNotice = ref('')

const currentBird = ref<Bird | undefined>()
const plumageSwatches = computed(() => getPlumageSwatches(currentBird.value?.colors))
const dietItems = computed(() => (currentBird.value?.diet ?? []).map(resolveDietItem))
const rangeSizeTooltip = computed(() => getRangeSizeTooltip(currentBird.value?.distributionRangeSize))
const isV3 = computed(() => isV3PipelineBird(currentBird.value))
const displayedLocations = computed(() => isV3.value
  ? resolveV3Locations(currentBird.value?.bestSeenAt)
  : birdLocationLinks(currentBird.value?.bestSeenAt))
const v3Movement = computed(() => resolveV3MovementFacts(currentBird.value))
const habitatPrimaryLabel = computed(() => isV3.value ? v3Movement.value.primaryLabel : 'Migration')
const habitatPrimaryValue = computed(() => isV3.value ? v3Movement.value.primaryValue : currentBird.value?.migrationStatus)
const habitatSecondaryLabel = computed(() => isV3.value
  ? v3Movement.value.secondaryLabel
  : (currentBird.value?.seasonalityInIndia ? 'Seasonal status in India' : null))
const habitatSecondaryValue = computed(() => isV3.value
  ? v3Movement.value.secondaryValue
  : currentBird.value?.seasonalityInIndia)
const habitatPrimaryTooltip = computed(() => {
  if (habitatPrimaryLabel.value === 'Status in India')
    return getSeasonalityTooltip(habitatPrimaryValue.value)
  return getMovementTooltip(habitatPrimaryValue.value)
})
const habitatSecondaryTooltip = computed(() => {
  if (habitatSecondaryLabel.value === 'Presence in India' || habitatSecondaryLabel.value === 'Seasonality')
    return getSeasonalityTooltip(habitatSecondaryValue.value)
  return getMovementTooltip(habitatSecondaryValue.value)
})
const previousSerial = computed(() => currentBird.value?.neighbors?.previous)
const nextSerial = computed(() => currentBird.value?.neighbors?.next)
const nextStatus = computed(() => nextSerial.value === null ? 'end' : navigationStatus[1])
const images = ref<Image[]>([])
const activeImage = ref(0)
const loading = ref(true)

const { iucnStatus, iucnStatusLabel, iucnStatusExplanation, iucnChipClass } = useIucnStatus(currentBird)
const rarity = computed(() => currentBird.value?.rarity ? getRarity(currentBird.value.rarity) : null)
const sharing = ref(false)
const shareNotice = ref('')
const shareFollowUp = shallowRef<{ card: PreparedBirdCard, manual: boolean }>()
let preparedShare: { photo: string, request: Promise<PreparedBirdCard> } | undefined

const birdSize = computed(() => formatBirdSize(currentBird.value?.size, currentBird.value?.lengthCm, currentBird.value?.sizeRange))
const weightDisplay = computed(() => formatBirdWeight(currentBird.value?.weightG))
const wingspanDisplay = computed(() => formatBirdWingspan(currentBird.value?.wingspanCm))
const archivalNotice = computed(() => isV3.value ? resolveArchivalNotice(currentBird.value, images.value.length) : null)

const birdId = computed(() => currentBird.value?.serialNumber ?? routeBirdId.value)
const aviCommonsMode = isAviCommonsMode()
const currentImageUrl = computed(() => {
  const img = images.value[activeImage.value]
  return img ? birdImageUrl(img, birdId.value) : ''
})
const imageCredit = computed(() => (aviCommonsMode && images.value.length ? getAviCommonsAttribution(birdId.value) : null))
const imageCreditText = computed(() => {
  const credit = imageCredit.value
  if (!credit)
    return ''
  return [credit.by ? `© ${credit.by}` : '', credit.license].filter(Boolean).join(' · ')
})

function getPreparedShare(bird: Bird, photo: string) {
  if (preparedShare?.photo === photo)
    return preparedShare.request

  const request = prepareBirdCard(bird, photo, isBotd(bird.serialNumber))
  preparedShare = { photo, request }
  request.catch(() => {
    if (preparedShare?.request === request)
      preparedShare = undefined
  })
  return request
}

watch([() => currentBird.value?.serialNumber, currentImageUrl], (_, __, onCleanup) => {
  preparedShare = undefined
  shareNotice.value = ''
  shareFollowUp.value = undefined

  const bird = currentBird.value
  if (!bird || typeof navigator.share !== 'function' || !navigator.canShare)
    return

  const photo = currentImageUrl.value
  const timer = window.setTimeout(() => {
    void getPreparedShare(bird, photo)
  }, 350)
  onCleanup(() => window.clearTimeout(timer))
})

async function share() {
  const bird = currentBird.value
  if (!bird || sharing.value)
    return

  const photo = currentImageUrl.value
  sharing.value = true
  shareNotice.value = ''
  shareFollowUp.value = undefined
  try {
    const card = await getPreparedShare(bird, photo)
    if (pageRequest.signal.aborted || currentImageUrl.value !== photo)
      return

    const result = await sharePreparedBirdCard(card)
    if (result === 'ready') {
      shareNotice.value = 'Card ready. Tap Share again.'
      showToast('Card ready. Tap Share again.', 'info')
    }
    else {
      shareFollowUp.value = { card, manual: result === 'manual' }
    }
  }
  catch {
    shareNotice.value = 'Couldn’t prepare the card. Try again.'
    showToast('Couldn’t prepare the card. Try again.', 'error')
  }
  finally {
    sharing.value = false
  }
}

const previousUnavailable = computed(() => birdId.value <= 1 || previousSerial.value === null || navigationStatus[-1] === 'end')

async function fillMissingNeighbors(bird: Bird) {
  if (bird.neighbors)
    return

  try {
    const neighbors = await resolveBirdNeighbors(bird.serialNumber, pageRequest.signal)
    if (!pageRequest.signal.aborted)
      currentBird.value = { ...bird, neighbors }
  }
  catch {
    // The species stays readable if the catalog is unavailable.
  }
}

const {
  isSupported: speechSupported,
  isSpeaking,
  isPreparing: isPreparingSpeech,
  activeVoiceName,
  speak: speakText,
  stop: stopSpeech,
} = useSpeech()

function toggleSpeech() {
  if (!currentBird.value?.identification)
    return
  if (isSpeaking.value) {
    stopSpeech(true)
    return
  }
  speakText(formatNarrationText(currentBird.value.name, currentBird.value.identification))
}

const calloutExpanded = ref(false)
const calloutCanExpand = ref(false)
const calloutEl = ref<HTMLElement | null>(null)

function measureCalloutOverflow() {
  if (!isPhone.value || !calloutEl.value) {
    calloutCanExpand.value = false
    return
  }
  if (calloutExpanded.value) {
    calloutCanExpand.value = true
    return
  }
  calloutCanExpand.value = calloutEl.value.scrollHeight > calloutEl.value.clientHeight + 2
}

watch([() => currentBird.value?.serialNumber, isPhone], async () => {
  stopSpeech()
  calloutExpanded.value = false
  await nextTick()
  measureCalloutOverflow()
})

onMounted(async () => {
  await nextTick()
  measureCalloutOverflow()
})

const imageTags = computed(() => {
  if (aviCommonsMode)
    return []
  const tags = images.value[activeImage.value]?.tags ?? []
  const labels = tags.map(tag => tag.replace(/_+/g, ' ').trim())
  return [...new Set(labels.filter(label => label && label.toLowerCase() !== 'default'))]
})

async function getBirdData(id: number) {
  if (!Number.isInteger(id) || id < 1) {
    currentBird.value = undefined
    images.value = []
    loading.value = false
    return false
  }

  loading.value = true
  activeImage.value = 0
  try {
    const bird = preparedBird ?? await fetchBirdDetail(id, pageRequest.signal)
    if (bird) {
      currentBird.value = bird
      if (aviCommonsMode) {
        const aviUrl = getAviCommonsImageUrl(bird.serialNumber, 480)
        images.value = aviUrl ? [{ file: null, cdn: aviUrl, tags: [] }] : []
      }
      else {
        images.value = bird.meta?.images ?? []
      }
      void fillMissingNeighbors(bird)
      return true
    }

    currentBird.value = undefined
    images.value = []
    return false
  }
  catch {
    currentBird.value = undefined
    images.value = []
    return false
  }
  finally {
    loading.value = false
  }
}

async function changeSpecies(direction: BirdDirection) {
  if (changingSpecies.value || (direction === -1 ? previousUnavailable.value : nextStatus.value === 'end'))
    return
  galleryNotice.value = ''
  navigationStatus[direction] = 'loading'
  try {
    const knownNeighbor = direction === -1 ? previousSerial.value : nextSerial.value
    const neighbor = await prepareAdjacentBird(birdId.value, direction, pageRequest.signal, knownNeighbor)
    if (neighbor === null) {
      navigationStatus[direction] = 'end'
      galleryNotice.value = direction === -1 ? 'First species in the catalog.' : 'Last species in the catalog.'
      return
    }
    if (await router.push(`/bird/${neighbor}`))
      navigationStatus[direction] = 'ready'
  }
  catch {
    if (pageRequest.signal.aborted)
      return
    navigationStatus[direction] = 'error'
    galleryNotice.value = 'Couldn’t load the species. Try again.'
  }
}

function prevImage() {
  if (activeImage.value > 0)
    activeImage.value--
}

function nextImage() {
  if (activeImage.value < images.value.length - 1)
    activeImage.value++
}

let touchStart: Touch | undefined
function onTouchStart(e: TouchEvent) {
  touchStart = e.touches.length === 1 ? e.touches[0] : undefined
}
function onTouchEnd(e: TouchEvent) {
  const start = touchStart
  touchStart = undefined
  const end = e.changedTouches[0]
  if (!start || end?.identifier !== start.identifier)
    return
  const dx = end.clientX - start.clientX
  const dy = end.clientY - start.clientY
  if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.4)
    return
  if (dx < 0)
    nextImage()
  else
    prevImage()
}

function onKeydown(e: KeyboardEvent) {
  if (isPhone.value)
    return
  if (e.defaultPrevented || (e.target instanceof HTMLElement && e.target.closest('button, select, input, a')))
    return
  if (e.key === 'ArrowUp' && currentBird.value)
    changeSpecies(-1)
  if (e.key === 'ArrowDown' && currentBird.value)
    changeSpecies(1)
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  if (preparedBird)
    window.scrollTo(0, 0)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  pageRequest.abort()
})
void getBirdData(routeBirdId.value)
</script>

<template>
  <div v-if="loading" class="detail-loader">
    <div class="loader" role="status">
      <div class="loader-dots">
        <span /><span /><span />
      </div>
    </div>
  </div>
  <div v-else-if="currentBird" class="bird-detail">
    <div class="bird-first-fold">
      <div class="bird-overview">
        <div class="bird-gallery" :class="{ 'bird-gallery--with-controls': images.length > 1 }">
          <div
            class="bird-detail-image"
            @touchstart.passive="onTouchStart"
            @touchend.passive="onTouchEnd"
            @touchcancel="touchStart = undefined"
          >
            <BirdImage
              v-if="images.length"
              :src="birdImageUrl(images[activeImage], birdId)"
              :alt="currentBird.name"
              :colors="currentBird.colors"
            />
            <div v-else-if="archivalNotice" class="bird-archival-plate">
              <div class="bird-archival-inner">
                <span class="bird-archival-eyebrow">{{ archivalNotice.eyebrow }}</span>
                <p class="bird-archival-title">
                  {{ archivalNotice.title }}
                </p>
                <p class="bird-archival-copy">
                  {{ archivalNotice.description }}
                </p>
              </div>
            </div>
            <div v-else class="bird-no-photo">
              <div i-ph-camera-slash class="bird-no-photo-icon" />
              <span class="bird-no-photo-label">No photo</span>
            </div>

            <div v-if="isPhone && imageTags.length" class="image-tags">
              <span v-for="tag in imageTags" :key="tag" class="image-tag">
                {{ tag }}
              </span>
            </div>

            <span v-if="imageCreditText" class="image-credit">
              {{ imageCreditText }}
            </span>
          </div>

          <div v-if="isPhone || images.length > 1 || imageTags.length" class="bird-gallery-toolbar">
            <button
              v-if="isPhone"
              class="gallery-species-button gallery-species-button--previous"
              type="button"
              :aria-label="previousSerial ? `Previous species, ${formatSerial(previousSerial)}` : 'Previous species'"
              :aria-busy="navigationStatus[-1] === 'loading'"
              :disabled="previousUnavailable || changingSpecies"
              @click="changeSpecies(-1)"
            >
              <span v-if="navigationStatus[-1] === 'loading'" class="app-spinner" aria-hidden="true" />
              <span v-else i-ph-caret-left aria-hidden="true" />
              <span v-if="previousSerial" aria-hidden="true">{{ formatSerial(previousSerial) }}</span>
            </button>
            <div v-if="images.length > 1" class="carousel-controls" role="group" aria-label="Photo gallery">
              <button
                v-for="(_, i) in images"
                :key="i"
                class="carousel-dot"
                type="button"
                :aria-label="`Photo ${i + 1} of ${images.length}`"
                :aria-pressed="activeImage === i"
                @click="activeImage = i"
              />
              <span class="sr-only" aria-live="polite">Photo {{ activeImage + 1 }} of {{ images.length }}</span>
            </div>
            <button
              v-if="isPhone"
              class="gallery-species-button gallery-species-button--next"
              type="button"
              :aria-label="nextSerial ? `Next species, ${formatSerial(nextSerial)}` : 'Next species'"
              :aria-busy="navigationStatus[1] === 'loading'"
              :disabled="changingSpecies || nextStatus === 'end'"
              @click="changeSpecies(1)"
            >
              <span v-if="nextSerial" aria-hidden="true">{{ formatSerial(nextSerial) }}</span>
              <span v-if="navigationStatus[1] === 'loading'" class="app-spinner" aria-hidden="true" />
              <span v-else i-ph-caret-right aria-hidden="true" />
            </button>
            <div v-if="!isPhone && imageTags.length" class="image-tags image-tags--toolbar">
              <span v-for="tag in imageTags" :key="tag" class="image-tag">
                {{ tag }}
              </span>
            </div>
            <p v-if="isPhone && galleryNotice" class="gallery-navigation-notice" role="status">
              {{ galleryNotice }}
            </p>
          </div>
        </div>

        <div class="bird-detail-intro">
          <div class="bird-identity">
            <div class="bird-identity-names">
              <h1 class="bird-name">
                {{ currentBird.name }}
              </h1>
              <p class="bird-scientific">
                {{ currentBird.scientificName }}
              </p>
            </div>
            <button
              class="bird-share-cta"
              type="button"
              :disabled="sharing"
              :aria-label="sharing ? 'Creating bird card' : `Share bird card for ${formatSerial(currentBird.serialNumber)}`"
              title="Share bird card"
              @click="share"
            >
              <span class="bird-share-cta-serial" aria-hidden="true">{{ formatSerial(currentBird.serialNumber) }}</span>
              <span v-if="sharing" class="app-spinner bird-share-cta-icon" aria-hidden="true" />
              <span v-else i-ph-export-bold class="bird-share-cta-icon" aria-hidden="true" />
            </button>
          </div>

          <p v-if="shareNotice" class="bird-share-note" role="status">
            {{ shareNotice }}
          </p>
          <BirdCardShareOptions v-if="shareFollowUp" v-bind="shareFollowUp" />

          <div class="bird-badges">
            <div class="bird-badges-primary">
              <button
                class="detail-tag detail-tag--clickable capitalize"
                :style="{ '--group-ink': groupColor(currentBird.commonGroup).text }"
                :aria-label="`Browse all ${currentBird.commonGroup}`"
                @click="router.push({ path: '/', query: { group: currentBird.commonGroup } })"
              >
                <span class="bird-badge-group-name">{{ currentBird.commonGroup }}</span>
                <span i-ph-arrow-right class="group-pill-arrow" aria-hidden="true" />
              </button>
              <FieldTooltip
                v-if="iucnStatus"
                :title="iucnStatusLabel ? `${iucnStatus} · ${iucnStatusLabel}` : iucnStatus"
                :text="iucnStatusExplanation"
                align="start"
                placement="bottom"
              >
                <template #default="{ toggle, triggerAttrs }">
                  <button
                    type="button"
                    :aria-label="`Conservation status: ${iucnStatusLabel || iucnStatus}`"
                    v-bind="triggerAttrs"
                    class="iucn-chip"
                    :class="iucnChipClass"
                    @click="toggle"
                  >
                    <span class="iucn-dot" aria-hidden="true" />
                    <span class="iucn-code">{{ iucnStatus }}</span>
                  </button>
                </template>
              </FieldTooltip>
              <span
                v-if="rarity"
                class="rarity-chip"
                :style="{
                  '--rarity-color': rarity.color,
                  '--rarity-dark-color': rarity.darkColor,
                  '--rarity-tint': `${RARITY_TINT_PERCENT}%`,
                }"
              >
                <span i-ph-star-fill class="rarity-star" aria-hidden="true" />
                {{ rarity.label }}
              </span>
            </div>
            <span v-if="isBotd(currentBird.serialNumber)" class="botd-chip">
              <span i-ph-sun-horizon-duotone class="botd-chip-icon" />
              Bird of the Day
            </span>
            <span v-if="!currentBird.verification" class="unverified-chip" title="This record hasn't been cross-checked against eBird yet">
              <span i-ph-warning class="unverified-icon" />
              Unverified
            </span>
          </div>

          <div v-if="currentBird.identification" class="detail-callout-wrap">
            <p
              ref="calloutEl"
              class="detail-callout"
              :class="{
                'detail-callout--clamped': isPhone && !calloutExpanded,
                'detail-callout--expandable': isPhone && calloutCanExpand,
              }"
            >
              {{ currentBird.identification }}
            </p>
            <div v-if="(isPhone && calloutCanExpand) || speechSupported" class="detail-callout-actions">
              <button
                v-if="isPhone && calloutCanExpand"
                type="button"
                class="detail-callout-toggle"
                :aria-expanded="calloutExpanded"
                @click="calloutExpanded = !calloutExpanded"
              >
                <span>{{ calloutExpanded ? 'Show less' : 'Read more' }}</span>
                <span
                  :class="calloutExpanded ? 'i-ph-caret-up' : 'i-ph-caret-down'"
                  class="detail-callout-toggle-icon"
                  aria-hidden="true"
                />
              </button>
              <button
                v-if="speechSupported"
                type="button"
                class="detail-callout-listen"
                :class="{ 'detail-callout-listen--active': isSpeaking }"
                :aria-pressed="isSpeaking"
                :aria-busy="isPreparingSpeech"
                :aria-label="isPreparingSpeech ? 'Preparing audio, tap to cancel' : isSpeaking ? 'Stop reading identification' : `Listen to identification${activeVoiceName ? ` (${activeVoiceName})` : ''}`"
                :title="activeVoiceName ? `Voice: ${activeVoiceName}` : 'Read aloud'"
                @click="toggleSpeech"
              >
                <span
                  v-if="isPreparingSpeech"
                  class="app-spinner detail-callout-listen-icon"
                  aria-hidden="true"
                />
                <span
                  v-else
                  :class="isSpeaking ? 'i-ph-stop-circle' : 'i-ph-speaker-high'"
                  class="detail-callout-listen-icon"
                  aria-hidden="true"
                />
                <span>{{ isPreparingSpeech ? 'Preparing…' : isSpeaking ? 'Stop' : 'Listen' }}</span>
              </button>
            </div>
          </div>

          <div v-if="!isPhone" class="bird-nav-row">
            <button
              class="bird-nav-btn"
              type="button"
              :disabled="previousUnavailable || changingSpecies"
              :aria-label="previousSerial ? `Previous species, ${formatSerial(previousSerial)}` : 'Previous species'"
              :aria-busy="navigationStatus[-1] === 'loading'"
              @click="changeSpecies(-1)"
            >
              <span v-if="navigationStatus[-1] === 'loading'" class="app-spinner" aria-hidden="true" />
              <span v-else i-ph-caret-left aria-hidden="true" />
              <span v-if="previousSerial" class="bird-nav-serial" aria-hidden="true">{{ formatSerial(previousSerial) }}</span>
              <span v-else-if="!previousUnavailable" aria-hidden="true">Prev</span>
            </button>
            <button
              class="bird-nav-btn"
              type="button"
              :disabled="changingSpecies || nextStatus === 'end'"
              :aria-label="nextSerial ? `Next species, ${formatSerial(nextSerial)}` : 'Next species'"
              :aria-busy="navigationStatus[1] === 'loading'"
              @click="changeSpecies(1)"
            >
              <span v-if="nextSerial" class="bird-nav-serial" aria-hidden="true">{{ formatSerial(nextSerial) }}</span>
              <span v-else-if="nextStatus !== 'end'" aria-hidden="true">Next</span>
              <span v-if="navigationStatus[1] === 'loading'" class="app-spinner" aria-hidden="true" />
              <span v-else i-ph-caret-right aria-hidden="true" />
            </button>
          </div>
          <p v-if="!isPhone && galleryNotice" role="status">
            {{ galleryNotice }}
          </p>
        </div>

        <div class="intro-meta" :class="{ 'intro-meta--v3': isV3 }">
          <div class="detail-meta-item" :class="{ 'intro-meta-plumage': isV3 }">
            <span class="detail-meta-label">{{ isV3 ? 'Plumage' : 'Colors' }}</span>
            <div
              v-if="plumageSwatches.length"
              class="plumage-swatch-list"
              role="list"
              :aria-label="`Plumage colors: ${plumageSwatches.map(s => s.label).join(', ')}`"
            >
              <span
                v-for="swatch in plumageSwatches"
                :key="swatch.name"
                class="plumage-swatch-dot"
                role="listitem"
                tabindex="0"
                :style="{ backgroundColor: swatch.hex }"
                :aria-label="swatch.label"
                :data-label="swatch.label"
              />
            </div>
          </div>
          <div :class="isV3 ? 'intro-meta-specs' : 'intro-meta-legacy-specs'">
            <div v-if="birdSize.label || birdSize.length" class="detail-meta-item">
              <span class="detail-meta-label bird-size-label">
                Size
                <span v-if="birdSize.rank" class="bird-size-scale" aria-hidden="true">
                  <span v-for="step in birdSize.steps" :key="step" class="bird-size-dot" :class="{ 'bird-size-dot--filled': step <= birdSize.rank }" />
                </span>
              </span>
              <span class="detail-meta-value">
                {{ birdSize.label }}<template v-if="birdSize.label && birdSize.length"> · </template><span v-if="birdSize.length" class="size-display-detail">{{ birdSize.length }}</span>
              </span>
            </div>
            <div v-if="weightDisplay" class="detail-meta-item">
              <span class="detail-meta-label">Weight</span>
              <span class="detail-meta-value" :class="{ 'size-display-detail': isV3 }">{{ weightDisplay }}</span>
            </div>
            <div v-if="wingspanDisplay" class="detail-meta-item">
              <span class="detail-meta-label">Wingspan</span>
              <span class="detail-meta-value" :class="{ 'size-display-detail': isV3 }">{{ wingspanDisplay }}</span>
            </div>
          </div>
        </div>
      </div>

      <BirdDietPanel v-if="dietItems.length && !isV3" :items="dietItems" />

      <div class="bird-first-fold-left">
        <div class="bird-detail-panel bird-habitat" :class="{ 'bird-detail-panel--full': !currentBird.diet?.length && !isV3 }">
          <h2 class="panel-title">
            <span i-ph-compass class="panel-title-icon" aria-hidden="true" />
            <span>Habitat &amp; Range</span>
          </h2>
          <div class="detail-meta detail-meta--stacked">
            <div v-if="currentBird.habitat?.length" class="tag-row">
              <span v-for="h in currentBird.habitat" :key="h" class="detail-tag capitalize">{{ h }}</span>
            </div>
            <div v-if="displayedLocations.length" class="detail-meta-item">
              <span class="detail-meta-label">Where to look</span>
              <div class="tag-row">
                <template v-for="location in displayedLocations" :key="location.name">
                  <a
                    v-if="location.href"
                    :href="location.href"
                    :aria-label="`Search Google for ${location.name} (opens in a new tab)`"
                    class="detail-tag detail-tag--clickable location-chip"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span i-ph-map-pin class="location-pin-icon" aria-hidden="true" />
                    <span>{{ location.name }}</span>
                    <span i-ph-arrow-up-right class="group-pill-arrow" aria-hidden="true" />
                  </a>
                  <span v-else class="detail-tag v3-historical-tag">
                    {{ location.name }}
                  </span>
                </template>
              </div>
            </div>
            <div class="detail-meta-item detail-meta-pair">
              <div>
                <span class="detail-meta-label">Range size</span>
                <FieldTooltip
                  v-if="rangeSizeTooltip"
                  :text="rangeSizeTooltip"
                  align="start"
                  placement="top"
                >
                  <template #default="{ toggle, triggerAttrs }">
                    <button
                      type="button"
                      class="detail-meta-value field-info-term capitalize"
                      v-bind="triggerAttrs"
                      @click="toggle"
                    >
                      {{ currentBird.distributionRangeSize }}
                    </button>
                  </template>
                </FieldTooltip>
                <span v-else class="detail-meta-value capitalize">{{ currentBird.distributionRangeSize }}</span>
              </div>
              <div>
                <span class="detail-meta-label">{{ habitatPrimaryLabel }}</span>
                <FieldTooltip
                  v-if="habitatPrimaryTooltip"
                  :text="habitatPrimaryTooltip"
                  align="end"
                  placement="top"
                >
                  <template #default="{ toggle, triggerAttrs }">
                    <button
                      type="button"
                      class="detail-meta-value field-info-term capitalize"
                      :class="{ 'v3-extirpated-value': isV3 && v3Movement.isExtirpated && !v3Movement.secondaryValue }"
                      v-bind="triggerAttrs"
                      @click="toggle"
                    >
                      {{ habitatPrimaryValue }}
                    </button>
                  </template>
                </FieldTooltip>
                <span
                  v-else
                  class="detail-meta-value capitalize"
                  :class="{ 'v3-extirpated-value': isV3 && v3Movement.isExtirpated && !v3Movement.secondaryValue }"
                >
                  {{ habitatPrimaryValue }}
                </span>
              </div>
            </div>
            <div v-if="habitatSecondaryLabel && habitatSecondaryValue" class="detail-meta-item">
              <span class="detail-meta-label">{{ habitatSecondaryLabel }}</span>
              <FieldTooltip
                v-if="habitatSecondaryTooltip"
                :text="habitatSecondaryTooltip"
                align="start"
                placement="top"
              >
                <template #default="{ toggle, triggerAttrs }">
                  <button
                    type="button"
                    class="detail-meta-value field-info-term capitalize"
                    :class="{ 'v3-extirpated-value': isV3 && v3Movement.isExtirpated }"
                    v-bind="triggerAttrs"
                    @click="toggle"
                  >
                    {{ habitatSecondaryValue }}
                  </button>
                </template>
              </FieldTooltip>
              <span
                v-else
                class="detail-meta-value capitalize"
                :class="{ 'v3-extirpated-value': isV3 && v3Movement.isExtirpated }"
              >
                {{ habitatSecondaryValue }}
              </span>
            </div>
          </div>
        </div>

        <BirdDietPanel v-if="dietItems.length && isV3" :items="dietItems" />
      </div>

      <BirdV3Monograph v-if="isV3" :bird="currentBird" part="notes" />
    </div>

    <div v-if="isV3" class="bird-second-fold">
      <BirdV3Monograph :bird="currentBird" part="taxonomy" />
    </div>
    <HdVoiceModal />
  </div>
  <div v-else class="not-found">
    <div i-ph-binoculars class="not-found-icon" />
    <h1 class="not-found-title">
      Bird not found
    </h1>
    <p v-if="Number.isInteger(routeBirdId)" class="not-found-text">
      No match for <SerialBadge :serial="routeBirdId" />.
    </p>
    <p v-else class="not-found-text">
      The species number in this link is invalid.
    </p>
    <a href="/" class="not-found-link">
      <span i-ph-arrow-left />
      <span>Back to collection</span>
    </a>
  </div>
</template>
