import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

async function loadBaseUrl(value?: string) {
  vi.stubEnv('VITE_API_BASE_URL', value)
  vi.resetModules()
  return (await import('../src/composables/apiBase')).baseUrl
}

it('uses same-origin API paths unless another origin is configured', async () => {
  expect(await loadBaseUrl()).toBe('')
  expect(await loadBaseUrl('')).toBe('')
  expect(await loadBaseUrl('https://api.example/')).toBe('https://api.example')
})
