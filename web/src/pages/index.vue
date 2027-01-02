<script setup lang="ts">
import type { Bird, BirdListEntry } from '~/types/common'
import BirdImage from '~/components/BirdImage.vue'
import BirdListRow from '~/components/BirdListRow.vue'
import InstallBanner from '~/components/InstallBanner.vue'
import { baseUrl, fetchDailyBird } from '~/composables'
import { getCachedDailyBird } from '~/composables/botd'
import SerialBadge from '~/components/SerialBadge.vue'
import { birdImageUrl } from '~/composables/birdImageUrl'
import { formatFieldIndexHeading, parseHomeRouteFilters } from '~/composables/v3Bird'

const route = useRoute()
const router = useRouter()

interface GroupEntry { title: string, count: number }

function seededRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 0x100000000
  }
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const rng = seededRandom(seed)
  const result = [...arr]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

const PAGE_SIZE = 20
const SEARCH_HINTS = [
  'Search by name…',
  'Try a number: 0001',
  'Scientific name…',
  'Group, family, order…',
]

const searchQuery = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
const { focused: searchFocused } = useFocus(searchInput)
const isPhone = useMediaQuery('(max-width: 640px)')
const reducedMotion = usePreferredReducedMotion()
const pageVisibility = useDocumentVisibility()
const searchHintIndex = ref(0)
const canRotateHint = computed(() => reducedMotion.value !== 'reduce'
  && pageVisibility.value === 'visible' && !searchFocused.value && !searchQuery.value)
const { pause: pauseSearchHint, resume: resumeSearchHint } = useIntervalFn(() => {
  searchHintIndex.value = (searchHintIndex.value + 1) % SEARCH_HINTS.length
}, 4000, { immediate: false })
const searchPlaceholder = computed(() =>
  reducedMotion.value === 'reduce' ? 'Name, ID, or group…' : SEARCH_HINTS[searchHintIndex.value],
)

watch(canRotateHint, (rotate) => {
  if (rotate)
    resumeSearchHint()
  else
    pauseSearchHint()
}, { immediate: true })

const selectedGroup = ref('')
const selectedOrder = ref('')
const selectedFamily = ref('')
const hasTaxonomyFilter = computed(() => Boolean(selectedGroup.value || selectedOrder.value || selectedFamily.value))
const fieldIndexHeading = computed(() => formatFieldIndexHeading({
  group: selectedGroup.value,
  order: selectedOrder.value,
  family: selectedFamily.value,
}))
const groups = ref<GroupEntry[]>([])
const birds = ref<BirdListEntry[]>([])
const searchResults = ref<BirdListEntry[]>([])
const loading = ref(true)
const loadingMore = ref(false)
const searching = ref(false)
const searchFailed = ref(false)
const showDropdown = ref(false)
const error = ref<string | null>(null)
const hasNext = ref(false)
const currentPage = ref(1)
const totalCount = ref(0)
const birdOfTheDay = ref<Bird | null>(null)
const botdLoading = ref(true)
const dailyPhoto = computed(() => birdOfTheDay.value?.meta?.images?.map(birdImageUrl).find(Boolean))

let searchTimer: ReturnType<typeof setTimeout> | undefined
let blurTimer: ReturnType<typeof setTimeout> | undefined
let searchRequest: AbortController | undefined

function isNumericQuery(q: string) {
  return /^\d+$/.test(q)
}
function minSearchLen(q: string) {
  return isNumericQuery(q) ? 1 : 3
}

const normalizedSearch = computed(() => searchQuery.value.trim().replace(/^#(?=\d+$)/, ''))
const isSearchActive = computed(() => normalizedSearch.value.length >= minSearchLen(normalizedSearch.value))

const todaySeed = Math.floor(Date.now() / 86400000)

const orderedChips = computed(() =>
  seededShuffle(groups.value, todaySeed).slice(0, 8),
)

async function fetchGroups() {
  try {
    const response = await fetch(`${baseUrl}/v1.0/birds/groups`)
    const result = await response.json()
    if (result.success)
      groups.value = result.data
  }
  catch {
    // groups are non-critical
  }
}

function selectGroup(group: string) {
  const hadRouteTaxonomy = Boolean(route.query.group || route.query.order || route.query.family)
  selectedGroup.value = group
  selectedOrder.value = ''
  selectedFamily.value = ''
  if (hadRouteTaxonomy) {
    const nextQuery = { ...route.query }
    delete nextQuery.group
    delete nextQuery.order
    delete nextQuery.family
    if (group)
      nextQuery.group = group
    void router.replace({ path: '/', query: nextQuery })
  }
  onGroupChange()
}

async function fetchBirdOfTheDay() {
  const cached = getCachedDailyBird()
  if (cached) {
    birdOfTheDay.value = cached.bird
    botdLoading.value = false
    if (cached.isFresh)
      return
  }

  try {
    const fresh = await fetchDailyBird()
    if (!fresh) {
      if (!cached)
        birdOfTheDay.value = null
      return
    }
    if (!cached
      || fresh.serialNumber !== cached.bird.serialNumber
      || fresh.updated_at !== cached.bird.updated_at) {
      birdOfTheDay.value = fresh
    }
  }
  catch {
    // Keep cached daily bird when offline or refresh fails.
  }
  finally {
    botdLoading.value = false
  }
}

async function fetchBirds(page = 1) {
  const isFirstPage = page === 1
  try {
    if (isFirstPage)
      loading.value = true
    else loadingMore.value = true
    error.value = null

    const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) })
    if (selectedGroup.value)
      params.set('group', selectedGroup.value)
    if (selectedOrder.value)
      params.set('order', selectedOrder.value)
    if (selectedFamily.value)
      params.set('family', selectedFamily.value)

    const response = await fetch(`${baseUrl}/v1.0/birds?${params}`)
    const result = await response.json()

    if (result.success) {
      birds.value = isFirstPage ? result.data : [...birds.value, ...result.data]
      hasNext.value = result.pagination.hasNext
      currentPage.value = result.pagination.page
      totalCount.value = result.pagination.total
    }
    else {
      throw new Error('Failed to fetch birds data')
    }
  }
  catch (err: any) {
    error.value = err.message
  }
  finally {
    loading.value = false
    loadingMore.value = false
  }
}

function stopSearch() {
  clearTimeout(searchTimer)
  searchRequest?.abort()
  searchRequest = undefined
  searching.value = false
}

async function searchBirds(query: string, request: AbortController) {
  try {
    const params = new URLSearchParams({ search: query, size: '8' })
    const response = await fetch(`${baseUrl}/v1.0/birds?${params}`, { signal: request.signal })
    const result = await response.json()
    if (!response.ok || !result.success)
      throw new Error('Search failed')

    if (!request.signal.aborted)
      searchResults.value = result.data
  }
  catch {
    if (!request.signal.aborted)
      searchFailed.value = true
  }
  finally {
    if (searchRequest === request) {
      searchRequest = undefined
      searching.value = false
    }
  }
}

function triggerSearch(immediate = false) {
  clearTimeout(blurTimer)
  stopSearch()
  searchResults.value = []
  searchFailed.value = false
  showDropdown.value = isSearchActive.value
  if (!isSearchActive.value)
    return

  const request = new AbortController()
  const query = normalizedSearch.value
  searchRequest = request
  searching.value = true
  if (immediate)
    void searchBirds(query, request)
  else
    searchTimer = setTimeout(() => searchBirds(query, request), 300)
}

function onSearchInput() {
  triggerSearch(false)
}

function clearSearch() {
  searchQuery.value = ''
  if (route.query.q || route.query.search) {
    const nextQuery = { ...route.query }
    delete nextQuery.q
    delete nextQuery.search
    void router.replace({ path: '/', query: nextQuery })
  }
  onSearchInput()
}

function openDropdown() {
  clearTimeout(blurTimer)
  showDropdown.value = isSearchActive.value
}

function dismissDropdown(event: FocusEvent) {
  if (event.currentTarget instanceof HTMLElement && event.relatedTarget instanceof Node
    && event.currentTarget.contains(event.relatedTarget)) {
    return
  }

  blurTimer = setTimeout(() => {
    showDropdown.value = false
  }, 150)
}

function onGroupChange() {
  birds.value = []
  showDropdown.value = false
  fetchBirds(1)
}

function loadMore() {
  if (loadingMore.value || !hasNext.value)
    return

  fetchBirds(currentPage.value + 1)
}

const fieldIndex = ref<HTMLElement | null>(null)

watch([fieldIndex, birds, isPhone], ([list, , phone], _, onCleanup) => {
  if (!list || !phone)
    return

  const tabs = document.querySelector<HTMLElement>('.site-nav')
  if (!tabs)
    return

  const rows = Array.from(list.children)
  let rowObserver: IntersectionObserver | undefined

  // Account for the bottom tabs and the device's bottom safe area.
  const observeRows = () => {
    rowObserver?.disconnect()
    rowObserver = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, boundingClientRect, rootBounds } of entries) {
        const clipped = isIntersecting && rootBounds !== null && boundingClientRect.bottom > rootBounds.bottom
        target.classList.toggle('bird-row--clipped', clipped)
      }
    }, { rootMargin: `0px 0px -${tabs.offsetHeight}px 0px`, threshold: [0, 1] })
    for (const row of rows)
      rowObserver.observe(row)
  }

  observeRows()
  const tabSizeObserver = new ResizeObserver(observeRows)
  tabSizeObserver.observe(tabs)
  onCleanup(() => {
    tabSizeObserver.disconnect()
    rowObserver?.disconnect()
    for (const row of rows)
      row.classList.remove('bird-row--clipped')
  })
}, { flush: 'post' })

const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

function applyRouteFilters(query: Record<string, unknown>, initialLoad = false) {
  const parsed = parseHomeRouteFilters(query)
  const taxonomyChanged = parsed.group !== selectedGroup.value
    || parsed.order !== selectedOrder.value
    || parsed.family !== selectedFamily.value

  selectedGroup.value = parsed.group
  selectedOrder.value = parsed.order
  selectedFamily.value = parsed.family

  if (parsed.q !== searchQuery.value && (parsed.q || initialLoad)) {
    searchQuery.value = parsed.q
    triggerSearch(true)
  }

  if (!initialLoad && taxonomyChanged) {
    birds.value = []
    fetchBirds(1)
  }
}

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting)
        loadMore()
    },
    { rootMargin: '200px' },
  )

  applyRouteFilters(route.query, true)
  watch(() => route.query, nextQuery => applyRouteFilters(nextQuery, false))

  fetchGroups()

  fetchBirdOfTheDay()
  fetchBirds()

  watch(sentinel, (el, previousEl) => {
    if (previousEl)
      observer?.unobserve(previousEl)
    if (el)
      observer?.observe(el)
  }, { immediate: true })
})

onUnmounted(() => {
  stopSearch()
  clearTimeout(blurTimer)
  observer?.disconnect()
})
</script>

<template>
  <div class="home-page">
    <div class="search-container">
      <div class="home-masthead">
        <header class="page-hero">
          <img class="page-hero-mark" src="/featherbase-mark.png" alt="" width="56" height="56">
          <div class="page-hero-wordmark">
            <h1 class="page-hero-title">
              featherBase
            </h1>
            <p class="page-hero-tagline">
              Birds of the Indian Subcontinent
            </p>
          </div>
        </header>

        <div class="search-input-wrap" @focusout="dismissDropdown">
          <label class="sr-only" for="bird-search">Search all birds</label>
          <span id="bird-search-hint" class="sr-only">
            Enter a catalog number, or at least three characters of a common or scientific name, group, family, or order.
          </span>
          <div i-ph-magnifying-glass class="search-icon" />
          <input
            id="bird-search"
            ref="searchInput"
            v-model="searchQuery"
            type="text"
            :placeholder="searchPlaceholder"
            aria-describedby="bird-search-hint"
            autocomplete="off"
            maxlength="100"
            @input="onSearchInput"
            @focus="openDropdown"
          >
          <button
            v-if="searchQuery"
            class="search-clear"
            aria-label="Clear search"
            @mousedown.prevent
            @click="clearSearch"
          >
            <div i-ph-x />
          </button>

          <div v-if="showDropdown" class="search-dropdown">
            <div v-if="searching" class="search-dropdown-status" role="status">
              <span class="search-spinner" aria-hidden="true" />
              Searching birds…
            </div>
            <div v-else-if="searchFailed" class="search-dropdown-status" role="status">
              Search is unavailable. Try again in a moment.
              <button class="search-retry" type="button" @mousedown.prevent @click="onSearchInput">
                Retry
              </button>
            </div>
            <template v-else-if="searchResults.length">
              <BirdListRow v-for="bird in searchResults" :key="bird.id" :bird="bird" />
            </template>
            <div v-else class="search-dropdown-status">
              No birds found for "{{ searchQuery }}"
            </div>
          </div>
        </div>
      </div>

      <div v-if="groups.length" class="group-chips">
        <button
          class="group-chip"
          :class="{ active: !hasTaxonomyFilter }"
          :aria-pressed="!hasTaxonomyFilter"
          @click="selectGroup('')"
        >
          All
        </button>
        <button
          v-for="chip in orderedChips"
          :key="chip.title"
          class="group-chip capitalize"
          :class="{ active: selectedGroup === chip.title }"
          :aria-pressed="selectedGroup === chip.title"
          @click="selectGroup(chip.title)"
        >
          <span>{{ chip.title }}</span>
          <span class="chip-count">{{ chip.count }}</span>
        </button>
      </div>
      <div v-if="loading" class="loader" role="status">
        <div class="loader-dots">
          <span /><span /><span />
        </div>
      </div>
      <div v-if="error" class="status-box error" role="alert">
        {{ error }}
      </div>
    </div>

    <InstallBanner />

    <div v-if="botdLoading && !hasTaxonomyFilter" class="botd-card botd-skeleton" aria-hidden="true">
      <div class="botd-copy">
        <div class="botd-skeleton-label" />
        <div class="botd-skeleton-name" />
        <div class="botd-footer botd-skeleton-footer" />
      </div>
      <div class="botd-media" />
    </div>

    <a
      v-else-if="birdOfTheDay && !hasTaxonomyFilter"
      :href="`/bird/${birdOfTheDay.serialNumber}`"
      class="botd-card"
      :class="{ 'botd-card--text': !dailyPhoto }"
    >
      <div class="botd-copy">
        <p class="botd-label">Bird of the Day</p>
        <h2 class="botd-name">{{ birdOfTheDay.name }}</h2>
        <div class="botd-footer">
          <SerialBadge :serial="birdOfTheDay.serialNumber" />
          <span class="botd-cta">
            View species <span i-ph-arrow-right aria-hidden="true" />
          </span>
        </div>
      </div>

      <div v-if="dailyPhoto" class="botd-media">
        <BirdImage :src="dailyPhoto" :colors="birdOfTheDay.colors" />
      </div>
    </a>

    <div v-if="!loading" class="index-header">
      <span class="index-header-label">
        <span i-ph-list-dashes class="index-header-icon" />
        {{ fieldIndexHeading }}
      </span>
      <span class="index-header-count">{{ totalCount }} species</span>
    </div>

    <div v-if="!loading" ref="fieldIndex" class="bird-list">
      <BirdListRow v-for="bird in birds" :key="bird.id" :bird="bird" />
    </div>

    <div v-if="!loading && hasNext" ref="sentinel" class="scroll-loader">
      <div v-if="loadingMore" class="scroll-loader-dots">
        <span /><span /><span />
      </div>
    </div>
  </div>
</template>
