import { computed, ref, shallowRef } from 'vue'

const PROMPT_KEY = 'featherbase-install-dismissed'
const SESSION_KEY = 'featherbase-install-modal-shown'
const PROMPT_INTERVAL = 14 * 24 * 60 * 60 * 1000

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface InstallPromptGateInput {
  canInstall: boolean
  dismissed: boolean
  shownInSession: boolean
  explored: boolean
}

export function shouldTriggerInstallModal({
  canInstall,
  dismissed,
  shownInSession,
  explored,
}: InstallPromptGateInput): boolean {
  return canInstall && !dismissed && !shownInSession && explored
}

const deferredPrompt = shallowRef<InstallPrompt | null>(null)
const displayMode = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)')
  : null

const isStandalone = ref(
  Boolean(displayMode?.matches || (typeof navigator !== 'undefined' && (navigator as Navigator & { standalone?: boolean }).standalone === true)),
)

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const isIOS = /iphone|ipad|ipod/i.test(ua)
  || (/macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)
const isMacSafari = !isIOS
  && /macintosh/i.test(ua)
  && /safari/i.test(ua)
  && !/chrome|chromium|crios|edg|opr|fxios/i.test(ua)

function wasDismissed() {
  try {
    return Date.now() - Number(localStorage.getItem(PROMPT_KEY) ?? 0) < PROMPT_INTERVAL
  }
  catch {
    return false
  }
}

function wasShownInSession() {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1'
  }
  catch {
    return false
  }
}

const dismissed = ref(wasDismissed())
const shownInSession = ref(wasShownInSession())
const explored = ref(false)
const installModalOpen = ref(false)
let openTimer: ReturnType<typeof setTimeout> | undefined

const showInstallCard = computed(() => !isStandalone.value && (deferredPrompt.value !== null || isIOS || isMacSafari))
const hasNativePrompt = computed(() => deferredPrompt.value !== null)

function markSessionShown() {
  shownInSession.value = true
  try {
    sessionStorage.setItem(SESSION_KEY, '1')
  }
  catch {}
}

function scheduleModalCheck(delayMs = 800) {
  if (!shouldTriggerInstallModal({
    canInstall: showInstallCard.value,
    dismissed: dismissed.value,
    shownInSession: shownInSession.value,
    explored: explored.value,
  })) {
    return
  }
  clearTimeout(openTimer)
  openTimer = setTimeout(() => {
    if (shouldTriggerInstallModal({
      canInstall: showInstallCard.value,
      dismissed: dismissed.value,
      shownInSession: shownInSession.value,
      explored: explored.value,
    })) {
      markSessionShown()
      installModalOpen.value = true
    }
  }, delayMs)
}

export function recordInstallExploration(delayMs = 800) {
  if (explored.value && installModalOpen.value)
    return
  explored.value = true
  scheduleModalCheck(delayMs)
}

function dismissInstallModal() {
  clearTimeout(openTimer)
  installModalOpen.value = false
  dismissed.value = true
  markSessionShown()
  try {
    localStorage.setItem(PROMPT_KEY, String(Date.now()))
  }
  catch {}
}

export function initPwaListeners() {
  displayMode?.addEventListener('change', (event) => {
    isStandalone.value = event.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    if (isStandalone.value)
      installModalOpen.value = false
  })
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt.value = event as InstallPrompt
    if (explored.value)
      scheduleModalCheck(500)
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt.value = null
    dismissInstallModal()
  })
}

export function usePwaInstall() {
  async function installApp() {
    const prompt = deferredPrompt.value
    if (!prompt)
      return

    deferredPrompt.value = null
    try {
      await prompt.prompt()
      const choice = await prompt.userChoice
      if (choice?.outcome === 'accepted')
        dismissInstallModal()
      else
        installModalOpen.value = false
    }
    catch {
      installModalOpen.value = false
    }
  }

  return {
    showInstallCard,
    hasNativePrompt,
    installModalOpen,
    dismissInstallModal,
    recordInstallExploration,
    isIOS,
    isMacSafari,
    isStandalone,
    installApp,
  }
}
