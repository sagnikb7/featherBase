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
})
