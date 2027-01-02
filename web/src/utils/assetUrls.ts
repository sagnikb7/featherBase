const PUBLISHED_ASSETS = 'https://sagnikb7.github.io/featherbase-images'

/**
 * Where bird data and photos come from: this site itself in offline mode, otherwise the published
 * images repository or the copy of it at VITE_ASSETS_BASE_URL. Also used by the build, so the
 * settings are passed in.
 */
export function resolveAssetUrls(env: Record<string, string | undefined>) {
  if (env.VITE_IMG_DELIVERY_MODE === 'offline')
    return { data: '/data/', photos: '/images/birds/' }
  const base = (env.VITE_ASSETS_BASE_URL || PUBLISHED_ASSETS).replace(/\/+$/, '')
  return { data: `${base}/data/`, photos: `${base}/assets/images/optimised_birds/` }
}
