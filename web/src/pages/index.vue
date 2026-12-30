<script setup lang="ts">
import type { Bird, BirdListEntry } from '~/types/common'
import BirdImage from '~/components/BirdImage.vue'
import BirdListRow from '~/components/BirdListRow.vue'
import { baseUrl, fetchDailyBird, formatSerial } from '~/composables'
import { birdImageUrl } from '~/composables/birdImageUrl'

const route = useRoute()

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

const searchQuery = ref('')
const selectedGroup = ref('')
const groups = ref<GroupEntry[]>([])
const birds = ref<BirdListEntry[]>([])
const searchResults = ref<BirdListEntry[]>([])
const loading = ref(true)
const loadingMore = ref(false)
const searching = ref(false)
const showDropdown = ref(false)
const error = ref<string | null>(null)
const hasNext = ref(false)
const currentPage = ref(1)
const totalCount = ref(0)
const birdOfTheDay = ref<Bird | null>(null)
const botdLoading = ref(true)
const dailyPhoto = computed(() => birdOfTheDay.value?.meta?.images?.map(birdImageUrl).find(Boolean))

let searchTimer: ReturnType<typeof setTimeout> | null = null

function isNumericQuery(q: string) {
  return /^\d+$/.test(q)
}
function minSearchLen(q: string) {
  return isNumericQuery(q) ? 1 : 3
}

const isSearchActive = computed(() => searchQuery.value.length >= minSearchLen(searchQuery.value))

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
  selectedGroup.value = group
  onGroupChange()
}

async function fetchBirdOfTheDay() {
  try {
    birdOfTheDay.value = await fetchDailyBird()
  }
  catch {
    // non-critical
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

async function searchBirds(query: string) {
  if (query.length < minSearchLen(query)) {
    searchResults.value = []
    showDropdown.value = false
    return
  }

  searching.value = true
  try {
    const params = new URLSearchParams({ search: query, size: '8' })
    if (selectedGroup.value)
      params.set('group', selectedGroup.value)

    const response = await fetch(`${baseUrl}/v1.0/birds?${params}`)
    const result = await response.json()

    if (result.success) {
      searchResults.value = result.data
      showDropdown.value = true
    }
  }
  catch {
    searchResults.value = []
  }
  finally {
    searching.value = false
  }
}

function onSearchInput() {
  if (searchTimer)
    clearTimeout(searchTimer)

  if (searchQuery.value.length < minSearchLen(searchQuery.value)) {
    searchResults.value = []
    showDropdown.value = false
    return
  }
  searchTimer = setTimeout(() => searchBirds(searchQuery.value), 300)
}

function clearSearch() {
  searchQuery.value = ''
  searchResults.value = []
  showDropdown.value = false
}

function dismissDropdown() {
  setTimeout(() => {
    showDropdown.value = false
  }, 150)
}

function onGroupChange() {
  birds.value = []
  clearSearch()
  fetchBirds(1)
}

function loadMore() {
  if (loadingMore.value || !hasNext.value)
    return

  fetchBirds(currentPage.value + 1)
}

const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting)
        loadMore()
    },
    { rootMargin: '200px' },
  )

  // Pre-select group from query param (e.g. navigating from detail page group pill)
  const groupFromQuery = route.query.group as string | undefined
  if (groupFromQuery)
    selectedGroup.value = groupFromQuery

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
  if (searchTimer)
    clearTimeout(searchTimer)
  observer?.disconnect()
})
</script>

<template>
  <div class="home-page">
    <header class="page-hero">
      <h1 class="page-hero-title">
        <span class="page-hero-feather">feather</span><span class="page-hero-base">Base</span>
      </h1>
      <p class="page-hero-tagline">
        Birds of the Indian Subcontinent
      </p>
    </header>

    <div class="search-container">
      <div class="search-input-wrap">
        <label class="sr-only" for="bird-search">Search birds</label>
        <div i-ph-magnifying-glass class="search-icon" />
        <input
          id="bird-search"
          v-model="searchQuery"
          type="text"
          placeholder="Search birds, species or #serial…"
          autocomplete="off"
          :disabled="loading"
          @input="onSearchInput"
          @focus="isSearchActive && searchResults.length && (showDropdown = true)"
          @blur="dismissDropdown"
        >
        <button
          v-if="searchQuery"
          class="search-clear"
          aria-label="Clear search"
          @mousedown.prevent="clearSearch"
        >
          <div i-ph-x />
        </button>

        <div v-if="showDropdown" class="search-dropdown">
          <div v-if="searching" class="search-dropdown-status">
            Searching...
          </div>
          <template v-else-if="searchResults.length">
            <BirdListRow v-for="bird in searchResults" :key="bird.id" :bird="bird" />
          </template>
          <div v-else class="search-dropdown-status">
            No birds found for "{{ searchQuery }}"
          </div>
        </div>
      </div>

      <div v-if="groups.length" class="group-chips">
        <button
          class="group-chip"
          :class="{ active: selectedGroup === '' }"
          :aria-pressed="selectedGroup === ''"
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
          {{ chip.title }}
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

    <div v-if="botdLoading && !selectedGroup" class="botd-card botd-skeleton" aria-hidden="true">
      <div class="botd-copy">
        <div class="botd-skeleton-label" />
        <div class="botd-skeleton-name" />
        <div class="botd-skeleton-meta" />
      </div>
      <div class="botd-media" />
    </div>

    <a
      v-else-if="birdOfTheDay && !selectedGroup"
      :href="`/bird/${birdOfTheDay.serialNumber}`"
      class="botd-card"
      :class="{ 'botd-card--text': !dailyPhoto }"
    >
      <div class="botd-copy">
        <p class="botd-label">Bird of the Day</p>
        <h2 class="botd-name">{{ birdOfTheDay.name }}</h2>
        <p class="botd-scientific">{{ birdOfTheDay.scientificName }}</p>
        <div class="botd-footer">
          <span class="botd-serial">{{ formatSerial(birdOfTheDay.serialNumber) }}</span>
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
        {{ selectedGroup ? selectedGroup : 'Field Index' }}
      </span>
      <span class="index-header-count">{{ totalCount }} species</span>
    </div>

    <div v-if="!loading" class="bird-list">
      <BirdListRow v-for="bird in birds" :key="bird.id" :bird="bird" />
    </div>

    <div v-if="!loading && hasNext" ref="sentinel" class="scroll-loader">
      <div v-if="loadingMore" class="scroll-loader-dots">
        <span /><span /><span />
      </div>
    </div>
  </div>
</template>
