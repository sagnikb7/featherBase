import { ref } from 'vue'

export type ToastTone = 'info' | 'success' | 'error'

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

const toasts = ref<ToastItem[]>([])
let nextId = 1

export function dismissToast(id: number) {
  toasts.value = toasts.value.filter(t => t.id !== id)
}

export function showToast(message: string, tone: ToastTone = 'info', durationMs = 3400) {
  const id = nextId++
  toasts.value = [...toasts.value.slice(-2), { id, message, tone }]
  if (durationMs > 0) {
    setTimeout(() => {
      dismissToast(id)
    }, durationMs)
  }
  return id
}

export function useToast() {
  return {
    toasts,
    showToast,
    dismissToast,
  }
}
