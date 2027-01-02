import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { resolveAssetUrls } from '../src/utils/assetUrls'

const publicFiles = [
  'boot.css',
  'boot.js',
  'manifest.json',
  'featherbase-favicon.png',
  'featherbase-mark.png',
  'featherbase-apple.png',
  'featherbase-install-192.png',
  'featherbase-install-512.png',
  'fonts/fonts.css',
  'fonts/dm-mono-400.woff2',
  'fonts/dm-mono-500.woff2',
  'fonts/manrope-latin.woff2',
  'fonts/newsreader-latin-italic.woff2',
  'fonts/newsreader-latin.woff2',
]

const ON_DEMAND_ASSET_RE = /^assets\/(?:kokoro|ort-wasm)/

export function buildPwa(version: string): Plugin {
  let apiOrigin = ''
  let dataFiles: string[] = []
  return {
    name: 'featherbase-pwa',
    apply: 'build',
    configResolved({ env }) {
      apiOrigin = env.VITE_API_BASE_URL ? new URL(env.VITE_API_BASE_URL).origin : ''
      dataFiles = [`${resolveAssetUrls(env).data}catalog.json`]
    },
    // Starts the download before the app's own code has loaded.
    transformIndexHtml: () => dataFiles.map(href => ({
      tag: 'link',
      attrs: { rel: 'preload', as: 'fetch', crossorigin: true, href },
      injectTo: 'head' as const,
    })),
    generateBundle(_, bundle) {
      const source = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
      const assets = Object.keys(bundle)
        .filter(file => file.startsWith('assets/') && !ON_DEMAND_ASSET_RE.test(file))
        .sort()
      const hash = createHash('sha256').update(source).update(assets.join('\n')).update(apiOrigin).update(dataFiles.join('\n'))
      for (const file of ['index.html', ...publicFiles.map(name => `public/${name}`)])
        hash.update(readFileSync(new URL(`../${file}`, import.meta.url)))

      const entry = assets.find((file) => {
        const output = bundle[file]
        return output.type === 'chunk' && output.isEntry
      })
      if (!entry)
        this.error('Could not find the FeatherBase entry script for offline startup.')

      const release = JSON.stringify({
        id: `${version}-${hash.digest('hex').slice(0, 12)}`,
        entry,
        ...(apiOrigin && { apiOrigin }),
        dataFiles,
        files: [...assets, ...publicFiles],
      })
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source.replace('\'__FEATHERBASE_RELEASE__\'', JSON.stringify(release)),
      })
    },
  }
}
