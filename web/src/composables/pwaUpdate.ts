import { ref } from 'vue'

const updateAvailable = ref(false)
const updateDismissed = ref(false)
let reloading = false

function applyUpdate() {
  if (reloading)
    return
  reloading = true
  window.location.reload()
}

function dismissUpdate() {
  updateDismissed.value = true
}

export async function initPwaUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator))
    return

  let wasControlled = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Initial installation claims the current tab too.
    if (wasControlled) {
      updateAvailable.value = true
      updateDismissed.value = false
    }
    wasControlled = true
  })

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    const checkForUpdate = () => {
      if (navigator.onLine)
        registration.update().catch(() => {})
    }
    window.addEventListener('online', checkForUpdate)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible')
        return
      if (updateAvailable.value)
        applyUpdate()
      else
        checkForUpdate()
    })
    checkForUpdate()
  }
  catch {
    // Registration failure should not stop the field guide from opening.
  }
}

export function usePwaUpdate() {
  return { updateAvailable, updateDismissed, applyUpdate, dismissUpdate }
}
