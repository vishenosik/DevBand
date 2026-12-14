import { onMounted, onUnmounted, ref } from 'vue'

export const MOBILE_MAX_WIDTH = 768

function matchesMobile() {
  return typeof window !== 'undefined'
    && window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH}px)`).matches
}

export function useMobileLayout() {
  const isMobile = ref(matchesMobile())

  let mediaQuery: MediaQueryList | null = null

  function sync() {
    isMobile.value = window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH}px)`).matches
  }

  onMounted(() => {
    sync()
    mediaQuery = window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH}px)`)
    mediaQuery.addEventListener('change', sync)
  })

  onUnmounted(() => {
    mediaQuery?.removeEventListener('change', sync)
  })

  return { isMobile }
}
