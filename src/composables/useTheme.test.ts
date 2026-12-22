import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useTheme } from './useTheme'

type MediaQueryListener = (event: MediaQueryListEvent) => void

function mockMatchMedia(matches: boolean) {
  const listeners = new Set<MediaQueryListener>()
  const mediaQuery = {
    matches,
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener(_type: string, listener: EventListenerOrEventListenerObject) {
      if (typeof listener === 'function') {
        listeners.add(listener as MediaQueryListener)
      }
    },
    removeEventListener(_type: string, listener: EventListenerOrEventListenerObject) {
      if (typeof listener === 'function') {
        listeners.delete(listener as MediaQueryListener)
      }
    },
    addListener(listener: MediaQueryListener) {
      listeners.add(listener)
    },
    removeListener(listener: MediaQueryListener) {
      listeners.delete(listener)
    },
    dispatchEvent() {
      return true
    },
  } as MediaQueryList

  window.matchMedia = () => mediaQuery

  return {
    setMatches(next: boolean) {
      mediaQuery.matches = next
      const event = { matches: next, media: mediaQuery.media } as MediaQueryListEvent
      listeners.forEach((listener) => listener(event))
    },
  }
}

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
    mockMatchMedia(false)
  })

  afterEach(() => {
    localStorage.clear()
    useTheme().setThemePreference('system')
  })

  it('follows the system color scheme by default', () => {
    mockMatchMedia(true)
    const theme = useTheme()
    theme.setThemePreference('system')

    expect(theme.themePreference.value).toBe('system')
    expect(theme.themeMode.value).toBe('dark')
    expect(localStorage.getItem('devband-theme')).toBe('system')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('forces light theme even when the system prefers dark', () => {
    mockMatchMedia(true)
    const theme = useTheme()
    theme.setThemePreference('light')

    expect(theme.themePreference.value).toBe('light')
    expect(theme.themeMode.value).toBe('light')
    expect(localStorage.getItem('devband-theme')).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')
  })

  it('forces dark theme even when the system prefers light', () => {
    mockMatchMedia(false)
    const theme = useTheme()
    theme.setThemePreference('dark')

    expect(theme.themePreference.value).toBe('dark')
    expect(theme.themeMode.value).toBe('dark')
    expect(localStorage.getItem('devband-theme')).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('updates the resolved theme when the system preference changes', () => {
    const media = mockMatchMedia(false)
    const theme = useTheme()
    theme.setThemePreference('system')

    expect(theme.themeMode.value).toBe('light')

    media.setMatches(true)
    expect(theme.themeMode.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    media.setMatches(false)
    expect(theme.themeMode.value).toBe('light')
  })

  it('ignores system preference changes when the theme is forced', () => {
    const media = mockMatchMedia(false)
    const theme = useTheme()
    theme.setThemePreference('light')

    media.setMatches(true)
    expect(theme.themePreference.value).toBe('light')
    expect(theme.themeMode.value).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('keeps setThemeMode as a forced light or dark preference', () => {
    const theme = useTheme()
    theme.setThemeMode('dark')

    expect(theme.themePreference.value).toBe('dark')
    expect(theme.themeMode.value).toBe('dark')
    expect(localStorage.getItem('devband-theme')).toBe('dark')
  })
})
