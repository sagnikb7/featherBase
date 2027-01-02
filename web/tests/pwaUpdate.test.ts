// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { initPwaUpdates, usePwaUpdate } from '../src/composables/pwaUpdate'

describe('pwaUpdate', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('exposes update state and dismissUpdate toggles updateDismissed', () => {
    const { updateAvailable, updateDismissed, dismissUpdate } = usePwaUpdate()
    expect(typeof updateAvailable.value).toBe('boolean')
    dismissUpdate()
    expect(updateDismissed.value).toBe(true)
  })

  it('is safe to initialize when serviceWorker is unavailable', async () => {
    const orig = navigator.serviceWorker
    Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true })
    await expect(initPwaUpdates()).resolves.toBeUndefined()
    Object.defineProperty(navigator, 'serviceWorker', { value: orig, configurable: true })
  })

  it('installs after the first page has settled, and right away on later visits', async () => {
    vi.useFakeTimers()
    vi.stubEnv('PROD', true)
    const register = vi.fn().mockResolvedValue({ update: async () => {} })
    const visit = (controller: unknown) => {
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { controller, register, addEventListener: () => {} },
        configurable: true,
      })
      return initPwaUpdates()
    }

    const first = visit(null)
    await vi.advanceTimersByTimeAsync(2000)
    expect(register).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    await first
    expect(register).toHaveBeenCalledOnce()

    await visit({})
    expect(register).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })
})
