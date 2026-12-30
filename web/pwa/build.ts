import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

const publicFiles = [
  'boot.css',
  'boot.js',
  'manifest.json',
  'featherbase-favicon.png',
  'featherbase-mark.png',
  'featherbase-apple.png',
  'featherbase-install-192.png',
  'featherbase-install-512.png',
]

export function buildPwa(version: string): Plugin {
  return {
    name: 'featherbase-pwa',
    apply: 'build',
    generateBundle(_, bundle) {
      const source = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
      const assets = Object.keys(bundle).filter(file => file.startsWith('assets/')).sort()
      const hash = createHash('sha256').update(source).update(assets.join('\n'))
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
