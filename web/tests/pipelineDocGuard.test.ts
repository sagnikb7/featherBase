import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

const html = readFileSync(new URL('../../docs/pipeline-explainer.html', import.meta.url), 'utf8')
const headScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .slice(0, 2)
  .map(match => match[1])
  .join('\n')

function runHeadGuard(hostname: string, protocol = 'http:') {
  const favicon = { href: '../web/public/featherbase-favicon.png' }
  const documentElement = { innerHTML: '<main>secret</main>' }
  const doc = {
    documentElement,
    getElementById: (id: string) => (id === 'fb-favicon' ? favicon : null),
  }
  const win = { location: { hostname, protocol } }

  runInNewContext(headScripts, { window: win, document: doc, Error })
  return { documentElement, favicon }
}

describe('pipeline-explainer.html localhost guard', () => {
  it('allows localhost, 127.0.0.1, IPv6 loopback, and local file://', () => {
    for (const host of ['localhost', '127.0.0.1', '[::1]']) {
      const { documentElement, favicon } = runHeadGuard(host, 'http:')
      expect(documentElement.innerHTML).toBe('<main>secret</main>')
      expect(favicon.href).toBe('/featherbase-favicon.png')
    }

    const fileRun = runHeadGuard('', 'file:')
    expect(fileRun.documentElement.innerHTML).toBe('<main>secret</main>')
    expect(fileRun.favicon.href).toBe('../web/public/featherbase-favicon.png')
  })

  it('blanks the document and throws on any non-localhost domain', () => {
    const favicon = { href: '../web/public/featherbase-favicon.png' }
    const documentElement = { innerHTML: '<main>secret</main>' }
    const doc = {
      documentElement,
      getElementById: () => favicon,
    }
    const win = { location: { hostname: 'featherbase.netlify.app', protocol: 'https:' } }

    expect(() => runInNewContext(headScripts, { window: win, document: doc, Error }))
      .toThrow(/restricted to localhost/)
    expect(documentElement.innerHTML).toBe('')
  })
})
