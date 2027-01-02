// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { shouldTriggerInstallModal } from '../src/composables/pwaInstall'

describe('exploration-triggered PWA install modal gating', () => {
  it('stays closed on initial landing before the user starts exploring', () => {
    expect(shouldTriggerInstallModal({
      canInstall: true,
      dismissed: false,
      shownInSession: false,
      explored: false,
    })).toBe(false)
  })

  it('opens once the user explores when installable and not previously dismissed', () => {
    expect(shouldTriggerInstallModal({
      canInstall: true,
      dismissed: false,
      shownInSession: false,
      explored: true,
    })).toBe(true)
  })

  it('never opens when already installed, dismissed within cooldown, or shown in current session', () => {
    expect(shouldTriggerInstallModal({
      canInstall: false,
      dismissed: false,
      shownInSession: false,
      explored: true,
    })).toBe(false)

    expect(shouldTriggerInstallModal({
      canInstall: true,
      dismissed: true,
      shownInSession: false,
      explored: true,
    })).toBe(false)

    expect(shouldTriggerInstallModal({
      canInstall: true,
      dismissed: false,
      shownInSession: true,
      explored: true,
    })).toBe(false)
  })
})
