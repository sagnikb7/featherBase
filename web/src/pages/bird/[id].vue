<script setup lang="ts">
import type { BirdDirection, BirdNavigationStatus } from '~/composables/birdDetail'
import type { Bird, Image } from '~/types/common'
import { getRarity, groupColor, isBotd, shareBirdCard, useIucnStatus } from '~/composables'
import BirdImage from '~/components/BirdImage.vue'
import SerialBadge from '~/components/SerialBadge.vue'
import { birdLocationLinks, fetchBirdDetail, prepareAdjacentBird, resolveBirdNeighbors, takePreparedBird } from '~/composables/birdDetail'
import { birdImageUrl } from '~/composables/birdImageUrl'
import { formatBirdSize, formatSerial } from '~/composables/format'
import { RARITY_TINT_PERCENT } from '~/composables/rarity'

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
const locationLinks = computed(() => birdLocationLinks(currentBird.value?.bestSeenAt))
const previousSerial = computed(() => currentBird.value?.neighbors?.previous)
const nextSerial = computed(() => currentBird.value?.neighbors?.next)
const nextStatus = computed(() => nextSerial.value === null ? 'end' : navigationStatus[1])
const images = ref<Image[]>([])
const activeImage = ref(0)
const loading = ref(true)

const { iucnStatus, iucnStatusLabel, iucnStatusExplanation, iucnChipClass } = useIucnStatus(currentBird)
const rarity = computed(() => currentBird.value?.rarity ? getRarity(currentBird.value.rarity) : null)
const sharing = ref(false)
const primaryBadges = ref<HTMLElement | null>(null)
const conservationOpen = ref(false)

function closeConservationDetails() {
  conservationOpen.value = false
}

onClickOutside(primaryBadges, closeConservationDetails)
watch(isPhone, closeConservationDetails)

const birdSize = computed(() => formatBirdSize(currentBird.value?.size, currentBird.value?.lengthCm, currentBird.value?.sizeRange))

const weightDisplay = computed(() => {
  const w = currentBird.value?.weightG
  if (!w)
    return null
  const useKg = w.max >= 1000
  const fmt = (g: number) => useKg ? (g / 1000).toFixed(2) : `${g}`
  const unit = useKg ? 'kg' : 'g'
  return w.min === w.max ? `${fmt(w.min)} ${unit}` : `${fmt(w.min)}–${fmt(w.max)} ${unit}`
})

const wingspanDisplay = computed(() => {
  const w = currentBird.value?.wingspanCm
  if (!w)
    return null
  return w.min === w.max ? `${w.min} cm` : `${w.min}–${w.max} cm`
})

const currentImageUrl = computed(() => {
  const img = images.value[activeImage.value]
  return img ? birdImageUrl(img) : ''
})

async function share() {
  if (!currentBird.value || sharing.value)
    return

  sharing.value = true
  try {
    await shareBirdCard(currentBird.value, currentImageUrl.value, isBotd(currentBird.value.serialNumber))
  }
  finally {
    sharing.value = false
  }
}

const birdId = computed(() => currentBird.value?.serialNumber ?? routeBirdId.value)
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

const imageTags = computed(() => {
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
      images.value = bird.meta?.images ?? []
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
            :src="birdImageUrl(images[activeImage])"
            :alt="currentBird.name"
            :colors="currentBird.colors"
          />
          <div v-else class="bird-no-photo">
            <div i-ph-camera-slash class="bird-no-photo-icon" />
            <span class="bird-no-photo-label">No photo</span>
          </div>

          <div v-if="imageTags.length" class="image-tags">
            <span v-for="tag in imageTags" :key="tag" class="image-tag">
              {{ tag }}
            </span>
          </div>
        </div>

        <div v-if="isPhone || images.length > 1" class="bird-gallery-toolbar">
          <button
            v-if="isPhone"
            class="gallery-species-button gallery-species-button--previous"
            type="button"
            :aria-label="previousSerial ? `Previous species, ${formatSerial(previousSerial)}` : 'Previous species'"
            :aria-busy="navigationStatus[-1] === 'loading'"
            :disabled="previousUnavailable || changingSpecies"
            @click="changeSpecies(-1)"
          >
            <span v-if="navigationStatus[-1] === 'loading'" i-ph-hourglass-simple aria-hidden="true" />
            <span v-else i-ph-caret-left aria-hidden="true" />
            <span v-if="previousSerial" aria-hidden="true">{{ formatSerial(previousSerial) }}</span>
          </button>
          <div v-if="images.length > 1" class="carousel-controls" role="group" aria-label="Photo gallery">
            <button
              class="carousel-arrow"
              type="button"
              :aria-disabled="activeImage === 0"
              aria-label="Previous photo"
              @click="prevImage"
            >
              <span i-ph-caret-left aria-hidden="true" />
            </button>
            <select v-model="activeImage" class="carousel-picker" aria-label="Choose photo">
              <option v-for="(_, i) in images" :key="i" :value="i">
                {{ i + 1 }} of {{ images.length }}
              </option>
            </select>
            <button
              class="carousel-arrow"
              type="button"
              :aria-disabled="activeImage === images.length - 1"
              aria-label="Next photo"
              @click="nextImage"
            >
              <span i-ph-caret-right aria-hidden="true" />
            </button>
            <div class="carousel-dots">
              <button
                v-for="(_, i) in images"
                :key="i"
                class="carousel-dot"
                type="button"
                :aria-label="`Photo ${i + 1} of ${images.length}`"
                :aria-pressed="activeImage === i"
                @click="activeImage = i"
              />
            </div>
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
            <span v-if="navigationStatus[1] === 'loading'" i-ph-hourglass-simple aria-hidden="true" />
            <span v-else i-ph-caret-right aria-hidden="true" />
          </button>
          <p v-if="isPhone && galleryNotice" class="gallery-navigation-notice" role="status">
            {{ galleryNotice }}
          </p>
        </div>
      </div>

      <div class="bird-detail-intro">
        <div class="bird-identity">
          <SerialBadge class="bird-serial--mobile" :serial="currentBird.serialNumber" />
          <div class="bird-identity-names">
            <h1 class="bird-name">
              {{ currentBird.name }}
            </h1>
            <p class="bird-scientific">
              {{ currentBird.scientificName }}
            </p>
          </div>
        </div>

        <div class="bird-badges">
          <div ref="primaryBadges" class="bird-badges-primary" @keydown.esc="closeConservationDetails">
            <button
              class="detail-tag detail-tag--clickable capitalize"
              :style="{ '--group-ink': groupColor(currentBird.commonGroup).text }"
              :title="`Browse all ${currentBird.commonGroup}`"
              @click="router.push({ path: '/', query: { group: currentBird.commonGroup } })"
            >
              <span class="bird-badge-group-name">{{ currentBird.commonGroup }}</span>
              <span i-ph-caret-right class="group-pill-arrow" />
            </button>
            <component
              :is="isPhone ? 'button' : 'span'"
              v-if="iucnStatus"
              :type="isPhone ? 'button' : undefined"
              :title="isPhone ? undefined : iucnStatusExplanation"
              :aria-label="isPhone ? `Conservation status: ${iucnStatusLabel || iucnStatus}` : undefined"
              :aria-expanded="isPhone ? conservationOpen : undefined"
              :aria-controls="isPhone ? 'conservation-details' : undefined"
              :aria-describedby="isPhone && conservationOpen ? 'conservation-details' : undefined"
              class="iucn-chip"
              :class="iucnChipClass"
              @click="isPhone && (conservationOpen = !conservationOpen)"
            >
              <span class="iucn-dot" aria-hidden="true" />
              <span class="iucn-code">{{ iucnStatus }}</span>
              <span v-if="!isPhone" class="iucn-label">{{ iucnStatusLabel }}</span>
            </component>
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
            <p v-if="isPhone && iucnStatus" v-show="conservationOpen" id="conservation-details" class="conservation-details">
              {{ iucnStatusExplanation }}
            </p>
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

        <button
          class="bird-share-cta"
          :class="{ 'bird-share-cta--loading': sharing }"
          :disabled="sharing"
          :aria-label="sharing ? 'Creating bird card' : 'Share bird card'"
          @click="share"
        >
          <span i-ph-export-bold class="bird-share-cta-icon" aria-hidden="true" />
          <span class="bird-share-label">{{ sharing ? 'Creating card…' : 'Share Bird Card' }}</span>
          <div i-ph-arrow-right class="bird-share-cta-arrow" />
        </button>

        <p class="detail-callout">
          {{ currentBird.identification }}
        </p>

        <div v-if="!isPhone" class="bird-nav-row">
          <button
            class="bird-nav-btn"
            :disabled="previousUnavailable || changingSpecies"
            aria-label="Previous bird"
            @click="changeSpecies(-1)"
          >
            <div i-ph-caret-left />
            <span>Prev</span>
          </button>
          <SerialBadge :serial="currentBird.serialNumber" />
          <button
            class="bird-nav-btn"
            :disabled="changingSpecies || nextStatus === 'end'"
            aria-label="Next bird"
            @click="changeSpecies(1)"
          >
            <span>Next</span>
            <div i-ph-caret-right />
          </button>
        </div>
        <p v-if="!isPhone && galleryNotice" role="status">
          {{ galleryNotice }}
        </p>
      </div>

      <div class="intro-meta">
        <div class="detail-meta-item">
          <span class="detail-meta-label">Colors</span>
          <span class="detail-meta-value">{{ currentBird.colors }}</span>
        </div>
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
          <span class="detail-meta-value">{{ weightDisplay }}</span>
        </div>
        <div v-if="wingspanDisplay" class="detail-meta-item">
          <span class="detail-meta-label">Wingspan</span>
          <span class="detail-meta-value">{{ wingspanDisplay }}</span>
        </div>
      </div>

      <div v-if="currentBird.diet?.length" class="bird-detail-panel bird-diet">
        <h2 class="panel-title">
          Diet
        </h2>
        <div class="tag-row">
          <span v-for="d in currentBird.diet" :key="d" class="detail-tag capitalize">{{ d }}</span>
        </div>
      </div>
    </div>

    <div class="bird-detail-panel bird-habitat" :class="{ 'bird-detail-panel--full': !currentBird.diet?.length }">
      <h2 class="panel-title">
        Habitat & Range
      </h2>
      <div class="detail-meta detail-meta--stacked">
        <div v-if="currentBird.habitat?.length" class="tag-row">
          <span v-for="h in currentBird.habitat" :key="h" class="detail-tag capitalize">{{ h }}</span>
        </div>
        <div v-if="locationLinks.length" class="detail-meta-item">
          <span class="detail-meta-label">Where to look</span>
          <div class="tag-row">
            <a
              v-for="location in locationLinks"
              :key="location.name"
              :href="location.href"
              :aria-label="`Search Google for ${location.name} (opens in a new tab)`"
              class="detail-tag detail-tag--clickable location-chip"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{{ location.name }}</span>
              <span i-ph-arrow-square-out class="group-pill-arrow" aria-hidden="true" />
            </a>
          </div>
        </div>
        <div class="detail-meta-item detail-meta-pair">
          <div>
            <span class="detail-meta-label">Range size</span>
            <span class="detail-meta-value capitalize">{{ currentBird.distributionRangeSize }}</span>
          </div>
          <div>
            <span class="detail-meta-label">Migration</span>
            <span class="detail-meta-value capitalize">{{ currentBird.migrationStatus }}</span>
          </div>
        </div>
        <div v-if="currentBird.seasonalityInIndia" class="detail-meta-item">
          <span class="detail-meta-label">Seasonal status in India</span>
          <span class="detail-meta-value capitalize">{{ currentBird.seasonalityInIndia }}</span>
        </div>
      </div>
    </div>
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
