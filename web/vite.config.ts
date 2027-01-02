import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'
import Vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import UnoCSS from 'unocss/vite'
import VueRouter from 'unplugin-vue-router/vite'
import { VueRouterAutoImports } from 'unplugin-vue-router'
import { version } from '../package.json'
import { buildPwa } from './pwa/build'

const PIPELINE_PATHS = new Set(['/pipeline', '/pipeline/', '/pipeline-explainer.html'])
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])
const LOOPBACK_IPS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const PROXY_HEADERS = ['x-forwarded-for', 'x-forwarded-host', 'x-real-ip', 'forwarded']

function parseRequestHost(rawHost = '') {
  const host = rawHost.trim().toLowerCase()
  return host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0]
}

function isLoopbackDevRequest(headers: Record<string, unknown>, remoteAddress = '') {
  if (PROXY_HEADERS.some(header => Boolean(headers[header])))
    return false
  const host = parseRequestHost(String(headers.host ?? ''))
  return LOOPBACK_HOSTS.has(host) && LOOPBACK_IPS.has(remoteAddress)
}

function localPipelineDocPlugin(): Plugin {
  const docPath = path.resolve(__dirname, '../docs/pipeline-explainer.html')
  const assetsDir = path.resolve(__dirname, '../docs/pipeline')
  const assetRe = /^\/pipeline\/([\w-]+\.(css|js))$/i
  return {
    name: 'featherbase-local-pipeline-doc',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const [pathname = ''] = (req.url ?? '').split('?')
        const assetMatch = pathname.match(assetRe)
        if (!PIPELINE_PATHS.has(pathname) && !assetMatch)
          return next()

        if (!isLoopbackDevRequest(req.headers, req.socket.remoteAddress)) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.end('Not found')
          return
        }

        if (pathname === '/pipeline/') {
          res.statusCode = 302
          res.setHeader('Location', '/pipeline')
          res.end()
          return
        }

        if (assetMatch) {
          const filePath = path.join(assetsDir, assetMatch[1])
          if (!fs.existsSync(filePath)) {
            res.statusCode = 404
            res.end('Not found')
            return
          }
          res.statusCode = 200
          res.setHeader('Content-Type', assetMatch[2].toLowerCase() === 'css' ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(fs.readFileSync(filePath, 'utf8'))
          return
        }

        res.statusCode = 200
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.end(fs.readFileSync(docPath, 'utf8'))
      })
    },
  }
}

export default defineConfig({
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(version),
  },
  worker: {
    format: 'es',
  },
  resolve: {
    alias: {
      '~/': `${path.resolve(__dirname, 'src')}/`,
    },
  },

  server: {
    port: 8418,
    strictPort: true,
    proxy: {
      '/v1.0': {
        target: 'http://localhost:8888',
        changeOrigin: true,
      },
      '/_health': {
        target: 'http://localhost:8888',
        changeOrigin: true,
      },
      '/images': {
        target: 'http://localhost:8888',
        changeOrigin: true,
      },
    },
  },

  plugins: [
    localPipelineDocPlugin(),
    buildPwa(version),
    Vue(),

    // https://github.com/posva/unplugin-vue-router
    VueRouter(),

    // https://github.com/antfu/unplugin-auto-import
    AutoImport({
      imports: [
        'vue',
        '@vueuse/core',
        VueRouterAutoImports,
        {
          // add any other imports you were relying on
          'vue-router/auto': ['useLink'],
        },
      ],
      dts: true,
      dirs: [
        './src/composables',
      ],
      vueTemplate: true,
    }),

    // https://github.com/antfu/vite-plugin-components
    Components({
      dts: true,
    }),

    // https://github.com/antfu/unocss
    // see uno.config.ts for config
    UnoCSS(),
  ],
})
