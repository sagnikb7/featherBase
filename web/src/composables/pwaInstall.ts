interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>
}

const deferredPrompt = shallowRef<InstallPrompt | null>(null)
const displayMode = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)')
const isStandalone = ref(displayMode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

const PROMPT_KEY = 'featherbase-install-dismissed'
const PROMPT_INTERVAL = 14 * 24 * 60 * 60 * 1000

function wasDismissed() {
  try {
    return Date.now() - Number(localStorage.getItem(PROMPT_KEY) ?? 0) < PROMPT_INTERVAL
  }
  catch {
    return false
  }
}

const dismissed = ref(wasDismissed())
const showInstallCard = computed(() => !isStandalone.value && (deferredPrompt.value !== null || isIOS))
const showInstallBanner = computed(() => showInstallCard.value && !dismissed.value)

function dismissInstallBanner() {
  dismissed.value = true
  try {
    localStorage.setItem(PROMPT_KEY, String(Date.now()))
  }
  catch {}
}

export function initPwaListeners() {
  displayMode.addEventListener('change', (event) => {
    isStandalone.value = event.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  })
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt.value = event as InstallPrompt
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt.value = null
    dismissInstallBanner()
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
    }
    catch {
      // The browser can discard a prompt when the page loses focus.
    }
  }

  return { showInstallCard, showInstallBanner, dismissInstallBanner, isIOS, isStandalone, installApp }
}
