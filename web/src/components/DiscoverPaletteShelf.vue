<script setup lang="ts">
import type { DiscoverPaletteModule } from '~/types/common'
import BirdImage from '~/components/BirdImage.vue'
import SerialBadge from '~/components/SerialBadge.vue'
import { birdThumbnailPhotoUrl } from '~/composables/birdImageUrl'
import { getPlumageSwatches } from '~/utils/plumageColors'

const props = defineProps<{
  palette: DiscoverPaletteModule | null | undefined
  loading: boolean
}>()

const paletteSwatches = computed(() => getPlumageSwatches(props.palette?.colors))
</script>

<template>
  <div v-if="loading && !palette" class="discover-panel discover-palette discover-skeleton-shelf" aria-hidden="true">
    <div class="discover-skeleton-line discover-skeleton-line--short" />
    <div class="discover-skeleton-line discover-skeleton-line--title" />
    <div class="discover-palette-grid">
      <div v-for="n in 4" :key="n" class="discover-palette-card discover-skeleton-card" />
    </div>
  </div>

  <section
    v-else-if="palette?.previewBirds.length"
    class="discover-panel discover-palette"
    aria-labelledby="discover-palette-heading"
  >
    <div class="discover-section-head">
      <div class="discover-section-copy">
        <div class="discover-eyebrow-row">
          <span class="discover-eyebrow">Plumage Spotlight</span>
          <span v-if="paletteSwatches.length" class="discover-palette-dots" aria-hidden="true">
            <span
              v-for="swatch in paletteSwatches"
              :key="swatch.name"
              class="discover-palette-dot"
              :style="{ backgroundColor: swatch.hex }"
            />
          </span>
        </div>
        <h2 id="discover-palette-heading" class="discover-title">
          {{ palette.title }}
        </h2>
        <p class="discover-subtitle">
          {{ palette.subtitle }}
        </p>
      </div>

      <RouterLink
        :to="{ path: '/', query: { palette: palette.slug } }"
        class="discover-cta-link"
      >
        <span>All {{ palette.totalCount }}</span>
        <span i-ph-arrow-right class="discover-cta-arrow" aria-hidden="true" />
      </RouterLink>
    </div>

    <div class="discover-palette-grid">
      <RouterLink
        v-for="bird in palette.previewBirds"
        :key="bird.serialNumber"
        :to="`/bird/${bird.serialNumber}`"
        class="discover-photo-card"
      >
        <div class="discover-photo-media">
          <BirdImage
            v-if="birdThumbnailPhotoUrl(bird.thumbnail, bird.serialNumber)"
            :src="birdThumbnailPhotoUrl(bird.thumbnail, bird.serialNumber)"
            :alt="bird.name"
            :colors="palette.colors"
          />
        </div>
        <div class="discover-photo-caption">
          <div class="discover-photo-title-line">
            <SerialBadge :serial="bird.serialNumber" />
            <span class="discover-photo-name">{{ bird.name }}</span>
          </div>
          <span class="discover-photo-sci">{{ bird.scientificName }}</span>
        </div>
      </RouterLink>
    </div>
  </section>
</template>
