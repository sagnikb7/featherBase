<script setup lang="ts">
import type { BirdListEntry, DailyDiscoverPayload } from '~/types/common'
import BirdListRow from '~/components/BirdListRow.vue'
import FieldTooltip from '~/components/FieldTooltip.vue'
import SerialBadge from '~/components/SerialBadge.vue'
import { groupColor } from '~/composables'
import { birdThumbUrl, birdThumbnailPhotoUrl } from '~/composables/birdImageUrl'
import { formatSerial } from '~/composables/format'

interface GroupEntry {
  title: string
  count: number
}

const props = defineProps<{
  discover: DailyDiscoverPayload | null
  groups: GroupEntry[]
  loading: boolean
  totalSpecies: number
}>()

const emit = defineEmits<{
  selectGroup: [group: string]
}>()

const isPhone = useMediaQuery('(max-width: 640px)')
const catalogCount = computed(() => props.discover?.totalSpecies || props.totalSpecies || 0)

const groupsExpanded = ref(false)
const groupSort = ref<'count' | 'alpha'>('count')

const sortedGroups = computed(() => {
  if (groupSort.value === 'alpha')
    return [...props.groups].sort((a, b) => a.title.localeCompare(b.title))
  return props.groups
})

const defaultGroupLimit = computed(() => (isPhone.value ? 10 : 16))
const visibleGroups = computed(() => (
  groupsExpanded.value ? sortedGroups.value : sortedGroups.value.slice(0, defaultGroupLimit.value)
))
const hasMoreGroups = computed(() => props.groups.length > defaultGroupLimit.value)

const taxonomy101Text = 'All birds belong to Class Aves (inside Phylum Chordata — vertebrates). '
  + 'From broad to specific: Order (-iformes, shared body plan) → Family (-idae, close relatives) '
  + '→ Genus → Species (two-word Latin name).'

const taxonomy101Example = computed(() => {
  const fam = props.discover?.familySpotlight
  if (!fam)
    return 'Aves → Order → Family → Genus species'
  const sampleSci = fam.previewBirds[0]?.scientificName
  const parts = ['Aves', fam.order, fam.family, sampleSci].filter(Boolean)
  return `e.g. ${parts.join(' → ')}`
})

const singularThumbFailed = reactive<Record<number, boolean>>({})

function resolveSingularThumb(bird: BirdListEntry): string {
  const full = birdThumbnailPhotoUrl(bird.thumbnail, bird.serialNumber)
  if (singularThumbFailed[bird.serialNumber])
    return full
  return birdThumbUrl(bird.serialNumber) || full
}

function onSingularThumbError(bird: BirdListEntry) {
  if (!singularThumbFailed[bird.serialNumber])
    singularThumbFailed[bird.serialNumber] = true
}
</script>

<template>
  <div v-if="loading && !discover" class="discover-feed" aria-hidden="true">
    <div class="discover-bento-pair">
      <div class="discover-panel discover-skeleton-panel" />
      <div class="discover-panel discover-skeleton-panel" />
    </div>
  </div>

  <div v-else-if="discover" class="discover-feed">
    <!-- 1. Editorial Bento Pair: Interactive Field Insight + Explore Family -->
    <div class="discover-bento-pair">
      <section class="discover-panel discover-insight" aria-labelledby="discover-insight-heading">
        <div class="discover-section-copy">
          <span class="discover-eyebrow">{{ discover.insight.eyebrow }}</span>
          <h2 id="discover-insight-heading" class="discover-title">
            {{ discover.insight.title }}
          </h2>
          <p class="discover-headline">
            {{ discover.insight.headline }}
          </p>
        </div>

        <div class="insight-bars">
          <RouterLink
            v-for="bar in discover.insight.bars"
            :key="bar.id"
            :to="{ path: '/', query: bar.query }"
            class="insight-bar-row"
            :class="{ 'insight-bar-row--danger': bar.tone === 'danger' }"
          >
            <div class="insight-bar-top">
              <span class="insight-bar-label">{{ bar.label }}</span>
              <span class="insight-bar-meta">
                <span class="insight-bar-stat">{{ bar.count }} · {{ bar.pct }}%</span>
                <span i-ph-arrow-right class="discover-cta-arrow" aria-hidden="true" />
              </span>
            </div>
            <div class="insight-bar-track" aria-hidden="true">
              <div
                class="insight-bar-fill"
                :style="{ width: `${Math.min(100, Math.max(bar.count > 0 ? 3 : 0, bar.pct))}%` }"
              />
            </div>
          </RouterLink>
        </div>

        <div v-if="discover.insight.extremes" class="insight-extremes">
          <a :href="`/bird/${discover.insight.extremes.smallest.serialNumber}`" class="insight-extreme-chip">
            <span class="insight-extreme-role">Smallest</span>
            <span class="insight-extreme-name">{{ discover.insight.extremes.smallest.name }}</span>
            <span class="insight-extreme-val">{{ discover.insight.extremes.smallest.metric }}</span>
          </a>
          <a :href="`/bird/${discover.insight.extremes.largest.serialNumber}`" class="insight-extreme-chip">
            <span class="insight-extreme-role">Largest</span>
            <span class="insight-extreme-name">{{ discover.insight.extremes.largest.name }}</span>
            <span class="insight-extreme-val">{{ discover.insight.extremes.largest.metric }}</span>
          </a>
        </div>

        <div class="discover-card-foot">
          <p class="discover-footnote">
            {{ discover.insight.footnote }}
          </p>
          <RouterLink
            v-if="discover.insight.cta"
            :to="{ path: '/', query: discover.insight.cta.query }"
            class="discover-cta-link"
          >
            <span>{{ discover.insight.cta.label }}</span>
            <span i-ph-arrow-right class="discover-cta-arrow" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>

      <section
        v-if="discover.familySpotlight"
        class="discover-panel discover-family"
        aria-labelledby="discover-family-heading"
      >
        <div class="discover-section-copy">
          <div class="discover-eyebrow-split">
            <span class="discover-eyebrow">
              Explore Family<template v-if="discover.familySpotlight.order"> · {{ discover.familySpotlight.order }}</template>
            </span>

            <FieldTooltip
              title="Bird Taxonomy in 10 Seconds"
              :text="taxonomy101Text"
              :meta="taxonomy101Example"
              align="end"
              placement="bottom"
            >
              <template #default="{ toggle, triggerAttrs }">
                <button
                  type="button"
                  class="taxonomy-101-btn"
                  v-bind="triggerAttrs"
                  @click="toggle"
                >
                  <span>Taxonomy 101</span>
                  <span i-ph-info aria-hidden="true" />
                </button>
              </template>
            </FieldTooltip>
          </div>

          <div class="discover-family-heading-row">
            <h2 id="discover-family-heading" class="discover-title">
              {{ discover.familySpotlight.commonName || discover.familySpotlight.family }}
            </h2>
            <span v-if="discover.familySpotlight.commonName" class="discover-family-latin">
              {{ discover.familySpotlight.family }}
            </span>
          </div>
          <p class="discover-family-prose">
            {{ discover.familySpotlight.description }}
          </p>
        </div>

        <div class="discover-family-list">
          <BirdListRow
            v-for="bird in discover.familySpotlight.previewBirds"
            :key="bird.serialNumber"
            :bird="bird"
          />
        </div>

        <div class="discover-card-foot discover-card-foot--end">
          <RouterLink
            :to="{ path: '/', query: { family: discover.familySpotlight.family } }"
            class="discover-cta-link"
          >
            <span>All {{ discover.familySpotlight.totalCount }} in {{ discover.familySpotlight.family }}</span>
            <span i-ph-arrow-right class="discover-cta-arrow" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>
    </div>

    <!-- 2. Singular Lineages (Monotypic Indian Families) -->
    <section
      v-if="discover.singularLineages.length"
      class="discover-panel discover-singular"
      aria-labelledby="discover-singular-heading"
    >
      <div class="discover-section-copy">
        <span class="discover-eyebrow">One-of-a-Kind Lineages</span>
        <h2 id="discover-singular-heading" class="discover-title">
          Sole Representatives in India
        </h2>
        <p class="discover-subtitle">
          Indian bird families represented by just one documented species.
        </p>
      </div>

      <div class="discover-singular-grid">
        <a
          v-for="entry in discover.singularLineages"
          :key="entry.bird.serialNumber"
          :href="`/bird/${entry.bird.serialNumber}`"
          class="singular-card"
        >
          <div class="singular-card-head">
            <div class="bird-row-thumb" aria-hidden="true">
              <img
                v-if="resolveSingularThumb(entry.bird)"
                :src="resolveSingularThumb(entry.bird)"
                alt=""
                width="48"
                height="36"
                loading="lazy"
                decoding="async"
                class="bird-row-thumb-img"
                @error="onSingularThumbError(entry.bird)"
              >
              <span v-else i-ph-bird class="bird-row-thumb-fallback" />
            </div>
            <div class="singular-card-identity">
              <div class="discover-photo-title-line">
                <SerialBadge :serial="entry.bird.serialNumber" />
                <span class="singular-card-name">{{ entry.bird.name }}</span>
              </div>
              <span class="singular-card-taxon">{{ entry.family }} · {{ entry.commonName }}</span>
            </div>
            <span i-ph-arrow-right class="singular-card-arrow" aria-hidden="true" />
          </div>
          <p v-if="entry.hook" class="singular-card-hook">
            {{ entry.hook }}
          </p>
        </a>
      </div>
    </section>

    <!-- 3. All Common Groups Directory + Full Catalog Gateway -->
    <section
      v-if="groups.length"
      class="discover-panel discover-groups"
      aria-labelledby="discover-groups-heading"
    >
      <div class="discover-section-head">
        <div class="discover-section-copy">
          <span class="discover-eyebrow">Common Groups · {{ groups.length }} groups</span>
          <h2 id="discover-groups-heading" class="discover-title">
            Browse by Bird Group
          </h2>
          <p class="discover-subtitle">
            Pick any group to open its species list.
          </p>
        </div>

        <div class="discover-groups-controls">
          <button
            v-if="groupsExpanded"
            type="button"
            class="groups-sort-btn"
            @click="groupSort = groupSort === 'count' ? 'alpha' : 'count'"
          >
            {{ groupSort === 'count' ? 'Sort A–Z' : 'Sort by count' }}
          </button>
          <button
            v-if="hasMoreGroups"
            type="button"
            class="discover-cta-btn"
            :aria-expanded="groupsExpanded"
            @click="groupsExpanded = !groupsExpanded"
          >
            <span>{{ groupsExpanded ? 'Show fewer' : `Show all ${groups.length} groups` }}</span>
          </button>
        </div>
      </div>

      <div class="discover-groups-grid">
        <button
          v-for="group in visibleGroups"
          :key="group.title"
          type="button"
          class="group-directory-item capitalize"
          :style="{ '--group-ink': groupColor(group.title).text }"
          @click="emit('selectGroup', group.title)"
        >
          <span class="group-directory-name">{{ group.title }}</span>
          <span class="group-directory-meta">
            <span class="group-directory-count">{{ group.count }}</span>
            <span i-ph-arrow-right class="discover-cta-arrow" aria-hidden="true" />
          </span>
        </button>
      </div>

      <div v-if="catalogCount > 0" class="discover-card-foot">
        <span class="discover-footnote">
          Prefer sequential catalog numbers?
        </span>
        <RouterLink
          :to="{ path: '/', query: { view: 'all' } }"
          class="discover-cta-link"
        >
          <span>Open full #0001–#{{ formatSerial(catalogCount) }} index ({{ catalogCount }} species)</span>
          <span i-ph-arrow-right class="discover-cta-arrow" aria-hidden="true" />
        </RouterLink>
      </div>
    </section>
  </div>
</template>
