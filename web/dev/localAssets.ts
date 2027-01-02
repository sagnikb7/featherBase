import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import type { Plugin } from 'vite'

const SIBLING_REPO = path.resolve(__dirname, '../../../birdImages')
const FOLDERS = {
  '/data/': process.env.BIRD_DATA_DIR || path.join(SIBLING_REPO, 'data'),
  '/images/birds/': process.env.BIRD_IMAGES_DIR || path.join(SIBLING_REPO, 'assets/images/optimised_birds'),
}
const CONTENT_TYPES: Record<string, string> = { '.json': 'application/json', '.jpg': 'image/jpeg' }

/**
 * Serves bird data and photos from a clone of the images repository during `pnpm dev`.
 * Without a clone that holds the data, development uses the published files instead.
 */
export function localAssets(): Plugin {
  return {
    name: 'featherbase-local-assets',
    apply: 'serve',
    config() {
      if (!process.env.VITE_IMG_DELIVERY_MODE && fs.existsSync(path.join(FOLDERS['/data/'], 'catalog.json')))
        process.env.VITE_IMG_DELIVERY_MODE = 'offline'
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = decodeURIComponent((req.url ?? '').split('?')[0])
        const [prefix, folder] = Object.entries(FOLDERS).find(([start]) => pathname.startsWith(start)) ?? []
        if (!prefix || !folder)
          return next()

        // basename keeps requests inside the folder.
        const file = path.join(folder, path.basename(pathname))
        const type = CONTENT_TYPES[path.extname(file)]
        if (!type || !fs.existsSync(file)) {
          res.statusCode = 404
          return res.end('Not found')
        }
        res.setHeader('Content-Type', type)
        fs.createReadStream(file).pipe(res)
      })
    },
  }
}
