import { onMounted, onUnmounted, ref } from 'vue'

const KEYBOARD_INSET_THRESHOLD = 120

export function useVirtualKeyboard() {
  const isOpen = ref(false)
  const inset = ref(0)

  function sync() {
    const viewport = window.visualViewport
    if (!viewport) {
      inset.value = 0
      isOpen.value = false
      return
    }
    const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    inset.value = covered
    isOpen.value = covered > KEYBOARD_INSET_THRESHOLD
  }

  onMounted(() => {
    sync()
    window.visualViewport?.addEventListener('resize', sync)
    window.visualViewport?.addEventListener('scroll', sync)
    window.addEventListener('resize', sync)
  })

  onUnmounted(() => {
    window.visualViewport?.removeEventListener('resize', sync)
    window.visualViewport?.removeEventListener('scroll', sync)
    window.removeEventListener('resize', sync)
  })

  return { isOpen, inset }
}
