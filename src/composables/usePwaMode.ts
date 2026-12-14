import { onMounted, onUnmounted, ref } from 'vue'

export function isPwaStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const mediaStandalone = window.matchMedia('(display-mode: standalone)').matches
  const iosStandalone =
    'standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return mediaStandalone || iosStandalone
}

export function usePwaMode() {
  const isPwa = ref(isPwaStandalone())

  let mediaQuery: MediaQueryList | null = null

  function sync() {
    isPwa.value = isPwaStandalone()
  }

  onMounted(() => {
    sync()
    mediaQuery = window.matchMedia('(display-mode: standalone)')
    mediaQuery.addEventListener('change', sync)
  })

  onUnmounted(() => {
    mediaQuery?.removeEventListener('change', sync)
  })

  return { isPwa }
}
