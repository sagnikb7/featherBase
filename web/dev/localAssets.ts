import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import type { Plugin } from 'vite'

const SIBLING_REPO = path.resolve(__dirname, '../../../birdImages')
const FOLDERS = {
  '/data/': process.env.BIRD_DATA_DIR || path.join(SIBLING_REPO, 'data'),
  '/images/birds/': process.env.BIRD_IMAGES_DIR || path.join(SIBLING_REPO, 'assets/images/optimised_birds'),
  '/images/thumbs/': process.env.BIRD_THUMBS_DIR || path.join(SIBLING_REPO, 'assets/images/thumbs'),
}
const CONTENT_TYPES: Record<string, string> = {
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
}

/**
 * Serves bird data, photos, and thumbnails from the sibling birdImages clone during `pnpm dev`,
 * so local work never touches the CDN. Set VITE_IMAGE_SOURCE=github or avicommons to test remote sources.
 */
export function localAssets(): Plugin {
  return {
    name: 'featherbase-local-assets',
    apply: 'serve',
    config() {
      process.env.VITE_IMAGE_SOURCE ||= 'local'
    },
    configureServer(server) {
      if (process.env.VITE_IMAGE_SOURCE === 'local' && !fs.existsSync(path.join(FOLDERS['/data/'], 'catalog.json'))) {
        server.config.logger.warn(`No bird data in ${FOLDERS['/data/']}. Clone the images repository next to this one:\n`
          + '  git clone https://github.com/sagnikb7/featherbase-images.git ../birdImages')
      }
      server.middlewares.use((req, res, next) => {
        const pathname = decodeURIComponent((req.url ?? '').split('?')[0])
        const [prefix, folder] = Object.entries(FOLDERS).find(([start]) => pathname.startsWith(start)) ?? []
        if (!prefix || !folder)
          return next()

        const file = path.join(folder, pathname.slice(prefix.length))
        const type = CONTENT_TYPES[path.extname(file)]
        if (!type || path.relative(folder, file).startsWith('..') || !fs.existsSync(file)) {
          res.statusCode = 404
          return res.end('Not found')
        }
        res.setHeader('Content-Type', type)
        fs.createReadStream(file).pipe(res)
      })
    },
  }
}
