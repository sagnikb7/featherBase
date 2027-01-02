<script setup lang="ts">
import FieldTooltip from '~/components/FieldTooltip.vue'
import {
  buildV3MonographModel,
  isPlainPrimaryClick,
  navigateToSimilarSpecies,
  resolveSimilarSpeciesSerial,
} from '~/composables/v3Bird'
import { formatSerial } from '~/composables/format'
import type { SimilarSpeciesItem } from '~/composables/v3Bird'
import type { Bird } from '~/types/common'

const props = defineProps<{
  bird: Bird
  part?: 'notes' | 'taxonomy'
}>()

const router = useRouter()
const resolvingQuery = ref<string | null>(null)
const resolvedSerials = reactive<Record<string, number | null>>({})
let lookupController: AbortController | undefined
let preloadController: AbortController | undefined

const monograph = computed(() => buildV3MonographModel(props.bird))

watch(
  () => monograph.value.similarItems,
  async (items) => {
    if (props.part === 'taxonomy')
      return
    preloadController?.abort()
    const pending = items.filter(item => !(item.query in resolvedSerials))
    if (!pending.length)
      return

    const controller = new AbortController()
    preloadController = controller

    await Promise.all(pending.map(async (item) => {
      try {
        const serial = await resolveSimilarSpeciesSerial(item.query, controller.signal)
        if (!controller.signal.aborted)
          resolvedSerials[item.query] = serial
      }
      catch {
        // Ignore aborts and transient lookup failures; click still resolves on demand.
      }
    }))
  },
  { immediate: true },
)

async function onSimilarClick(event: MouseEvent, item: SimilarSpeciesItem) {
  if (!isPlainPrimaryClick(event))
    return

  event.preventDefault()
  if (resolvingQuery.value)
    return

  lookupController?.abort()
  const controller = new AbortController()
  lookupController = controller
  resolvingQuery.value = item.query

  try {
    await navigateToSimilarSpecies(item, props.bird.serialNumber, target => router.push(target), controller.signal)
  }
  finally {
    if (lookupController === controller) {
      lookupController = undefined
      resolvingQuery.value = null
    }
  }
}

onUnmounted(() => {
  lookupController?.abort()
  preloadController?.abort()
})
</script>

<template>
  <section
    v-if="part !== 'taxonomy' && monograph.hasFieldNotes"
    :class="monograph.panelClass"
    :aria-label="monograph.fieldNotesAriaLabel"
  >
    <h2 class="panel-title">
      <span i-ph-notebook class="panel-title-icon" aria-hidden="true" />
      <span>{{ monograph.fieldNotesTitle }}</span>
    </h2>

    <div class="detail-meta detail-meta--stacked">
      <div v-if="monograph.callText" class="detail-meta-item">
        <h3 class="detail-meta-label v3-note-heading">
          <span i-ph-waveform class="v3-note-icon" aria-hidden="true" />
          <span>Voice &amp; vocalizations</span>
        </h3>
        <p class="v3-note-prose">
          {{ monograph.callText }}
        </p>
      </div>

      <div v-if="monograph.juvenileText" class="detail-meta-item">
        <h3 class="detail-meta-label v3-note-heading">
          <span i-ph-bird class="v3-note-icon" aria-hidden="true" />
          <span>Juvenile &amp; immature</span>
        </h3>
        <p class="v3-note-prose">
          {{ monograph.juvenileText }}
        </p>
      </div>

      <div v-if="monograph.similarItems.length" class="detail-meta-item">
        <h3 v-if="monograph.showSimilarHeading" class="detail-meta-label v3-note-heading">
          <span i-ph-arrows-left-right class="v3-note-icon" aria-hidden="true" />
          <span>Similar in India</span>
        </h3>
        <div class="tag-row">
          <a
            v-for="item in monograph.similarItems"
            :key="item.label"
            :href="resolvedSerials[item.query] ? `/bird/${resolvedSerials[item.query]}` : item.href"
            class="detail-tag detail-tag--clickable v3-similar-chip"
            :aria-busy="resolvingQuery === item.query"
            @click="onSimilarClick($event, item)"
          >
            <span v-if="resolvedSerials[item.query]" class="v3-similar-serial">#{{ formatSerial(resolvedSerials[item.query]!) }}</span>
            <span class="v3-similar-label">{{ item.label }}</span>
          </a>
        </div>
      </div>
    </div>
  </section>

  <section
    v-if="part !== 'notes'"
    class="bird-detail-panel bird-v3-panel bird-taxonomy-panel"
    :class="{ 'bird-detail-panel--full': !monograph.hasFieldNotes }"
    aria-label="Classification and reference"
  >
    <h2 class="panel-title">
      <span i-ph-tree-structure class="panel-title-icon" aria-hidden="true" />
      <span>Classification &amp; Reference</span>
    </h2>

    <dl v-if="monograph.taxonomyRows.length" class="v3-lineage">
      <div v-for="row in monograph.taxonomyRows" :key="row.label" class="v3-lineage-row">
        <dt class="detail-meta-label">
          {{ row.label }}
        </dt>
        <dd class="v3-lineage-dd">
          <RouterLink
            :to="row.to"
            :class="row.linkClass"
            :style="row.style"
          >
            <span class="v3-lineage-name">
              <span class="v3-lineage-primary">{{ row.value }}</span>
              <span v-if="row.commonName" class="v3-lineage-common">{{ row.commonName }}</span>
            </span>
            <span class="v3-lineage-meta">
              <span v-if="row.count != null" class="v3-lineage-count">{{ row.count }}</span>
              <span i-ph-arrow-right class="group-pill-arrow" aria-hidden="true" />
            </span>
          </RouterLink>
          <FieldTooltip
            v-if="row.description"
            :title="row.commonName ? `${row.value} · ${row.commonName}` : row.value"
            :text="row.description"
            :meta="row.count != null ? `${row.count} species in FeatherBase` : null"
            align="end"
            placement="top"
          >
            <template #default="{ toggle, triggerAttrs }">
              <button
                type="button"
                class="v3-taxon-info-btn"
                :aria-label="`About ${row.label.toLowerCase()} ${row.value}`"
                v-bind="triggerAttrs"
                @click="toggle"
              >
                <span i-ph-info aria-hidden="true" />
              </button>
            </template>
          </FieldTooltip>
        </dd>
      </div>
    </dl>

    <div v-if="monograph.hasColophon" class="v3-colophon">
      <div v-if="monograph.reference.links.length" class="v3-ref-links">
        <a
          v-for="link in monograph.reference.links"
          :key="link.label"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
          class="v3-ebird-link"
          :aria-label="link.ariaLabel"
        >
          <span class="v3-ebird-label">{{ link.label }}</span>
          <span class="v3-ebird-meta">
            <span i-ph-arrow-up-right class="group-pill-arrow" aria-hidden="true" />
          </span>
        </a>
      </div>

      <p v-if="monograph.reference.provenanceText" class="v3-provenance">
        <span>{{ monograph.reference.provenanceText }}</span>
        <span v-if="monograph.reference.verifiedDate" class="v3-provenance-date">{{ monograph.reference.verifiedDate }}</span>
      </p>
    </div>
  </section>
</template>
