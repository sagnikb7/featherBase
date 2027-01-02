<script setup lang="ts">
import type { BirdListEntry } from '~/types/common'
import BirdListRow from '~/components/BirdListRow.vue'
import { queryBirds } from '~/composables/catalog'

const SEARCH_HINTS = [
  'Search by name…',
  'Try a number: 0001',
  'Scientific name…',
  'Group, family, order…',
]

const route = useRoute()
const router = useRouter()

const searchQuery = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
const { focused: searchFocused } = useFocus(searchInput)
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

const searchResults = ref<BirdListEntry[]>([])
const searching = ref(false)
const searchFailed = ref(false)
const showDropdown = ref(false)

let blurTimer: ReturnType<typeof setTimeout> | undefined
let latestSearch = 0

function isNumericQuery(q: string) {
  return /^\d+$/.test(q)
}

function minSearchLen(q: string) {
  return isNumericQuery(q) ? 1 : 3
}

const normalizedSearch = computed(() => searchQuery.value.trim().replace(/^#(?=\d+$)/, ''))
const isSearchActive = computed(() => normalizedSearch.value.length >= minSearchLen(normalizedSearch.value))

function stopSearch() {
  latestSearch++
  searching.value = false
}

async function triggerSearch(open = isSearchActive.value) {
  clearTimeout(blurTimer)
  stopSearch()
  searchFailed.value = false
  showDropdown.value = open && isSearchActive.value
  if (!isSearchActive.value) {
    searchResults.value = []
    return
  }

  const thisSearch = latestSearch
  searching.value = true
  try {
    const { data } = await queryBirds({ search: normalizedSearch.value, size: 8 })
    if (thisSearch === latestSearch)
      searchResults.value = data
  }
  catch {
    if (thisSearch === latestSearch) {
      searchResults.value = []
      searchFailed.value = true
    }
  }
  finally {
    if (thisSearch === latestSearch)
      searching.value = false
  }
}

function handleInput() {
  if (!searchQuery.value && (route.query.q || route.query.search))
    removeQueryParams()
  void triggerSearch(true)
}

function removeQueryParams() {
  const nextQuery = { ...route.query }
  delete nextQuery.q
  delete nextQuery.search
  void router.replace({ path: route.path, query: nextQuery })
}

function clearSearch() {
  searchQuery.value = ''
  if (route.query.q || route.query.search)
    removeQueryParams()
  void triggerSearch(false)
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

function closeDropdown() {
  clearTimeout(blurTimer)
  showDropdown.value = false
}

function onEscape(event: KeyboardEvent) {
  if (!showDropdown.value)
    return
  event.stopPropagation()
  closeDropdown()
}

watch(() => route.fullPath, () => {
  closeDropdown()
})

watch(() => route.query.q ?? route.query.search, (rawQ) => {
  const nextQ = typeof rawQ === 'string' ? rawQ : ''
  if (nextQ && nextQ !== searchQuery.value) {
    searchQuery.value = nextQ
    void triggerSearch(false)
  }
}, { immediate: true })

onUnmounted(() => {
  stopSearch()
  clearTimeout(blurTimer)
})
</script>

<template>
  <div class="search-input-wrap" @focusout="dismissDropdown" @keydown.esc="onEscape">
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
      @input="handleInput"
      @focus="openDropdown"
    >
    <button
      v-if="searchQuery"
      type="button"
      class="search-clear"
      aria-label="Clear search"
      @mousedown.prevent
      @click="clearSearch"
    >
      <div i-ph-x />
    </button>

    <div v-if="showDropdown" class="search-dropdown">
      <div v-if="searching && !searchResults.length" class="search-dropdown-status" role="status">
        <span class="search-spinner" aria-hidden="true" />
        Searching birds…
      </div>
      <div v-else-if="searchFailed" class="search-dropdown-status" role="status">
        Search is unavailable. Try again in a moment.
        <button class="search-retry" type="button" @mousedown.prevent @click="() => triggerSearch(true)">
          Retry
        </button>
      </div>
      <template v-else-if="searchResults.length">
        <BirdListRow v-for="bird in searchResults" :key="bird.id" :bird="bird" @click="closeDropdown" />
      </template>
      <div v-else class="search-dropdown-status" role="status">
        No birds found for "{{ searchQuery }}"
      </div>
    </div>
  </div>
</template>
