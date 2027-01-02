import imageSourcesConfig from '../config/imageSources.json'

export type ImageSourceId = keyof typeof imageSourcesConfig.sources

export interface ResolvedAssetUrls {
  source: ImageSourceId
  data: string
  photos: string
  thumbs: string
}

const DEFAULT_SOURCE: ImageSourceId = imageSourcesConfig.defaultSource as ImageSourceId

export function resolveImageSource(env: Record<string, string | undefined>): ImageSourceId {
  const raw = env.VITE_IMAGE_SOURCE?.trim().toLowerCase()
  if (raw === 'local' || raw === 'github' || raw === 'avicommons')
    return raw
  return DEFAULT_SOURCE
}

/**
 * Single source of truth for where bird data, full photos, and list thumbnails load from.
 * Controlled solely by VITE_IMAGE_SOURCE ("local" | "github" | "avicommons") with definitions
 * in web/src/config/imageSources.json. VITE_ASSETS_BASE_URL optionally overrides the base host
 * for self-hosted mirrors when using "github" or "avicommons" data.
 */
export function resolveAssetUrls(env: Record<string, string | undefined>): ResolvedAssetUrls {
  const source = resolveImageSource(env)
  const cfg = imageSourcesConfig.sources[source]

  if (source === 'local') {
    return {
      source,
      data: cfg.dataBaseUrl,
      photos: cfg.photosBaseUrl,
      thumbs: cfg.thumbsBaseUrl,
    }
  }

  const customBase = env.VITE_ASSETS_BASE_URL?.trim().replace(/\/+$/, '')
  if (customBase) {
    return {
      source,
      data: `${customBase}/data/`,
      photos: source === 'github' ? `${customBase}/assets/images/optimised_birds/` : cfg.photosBaseUrl,
      thumbs: source === 'github' ? `${customBase}/assets/images/thumbs/` : cfg.thumbsBaseUrl,
    }
  }

  return {
    source,
    data: cfg.dataBaseUrl,
    photos: cfg.photosBaseUrl,
    thumbs: cfg.thumbsBaseUrl,
  }
}
