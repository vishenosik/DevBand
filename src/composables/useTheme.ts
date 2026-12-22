import { computed, ref } from 'vue'
import { darkTheme } from 'naive-ui'
import type { GlobalTheme, GlobalThemeOverrides } from 'naive-ui'
import {
  buildThemeOverrides,
  cloneSemanticColors,
  type SemanticColors,
} from '../theme/colorUtils'
import {
  CUSTOM_PALETTE_ID,
  DEFAULT_PALETTE_ID,
  DEFAULT_SEMANTIC_COLORS,
  findPalettePreset,
} from '../theme/palettes'

export type ThemeMode = 'light' | 'dark'
export type ThemePreference = 'system' | ThemeMode

const THEME_STORAGE_KEY = 'devband-theme'
const PALETTE_STORAGE_KEY = 'devband-palette'
const SYSTEM_DARK_QUERY = '(prefers-color-scheme: dark)'

/** Matches Naive UI default common.bodyColor for light / dark themes. */
export const THEME_BODY_COLORS = {
  light: '#ffffff',
  dark: '#101014',
} as const

interface StoredPaletteSettings {
  paletteId: string
  customColors?: SemanticColors
}

function getSystemThemeMode(): ThemeMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia(SYSTEM_DARK_QUERY).matches ? 'dark' : 'light'
}

function resolveThemeMode(preference: ThemePreference): ThemeMode {
  return preference === 'system' ? getSystemThemeMode() : preference
}

function loadThemePreference(): ThemePreference {
  const stored = localStorage.getItem(THEME_STORAGE_KEY)
  if (stored === 'dark' || stored === 'light' || stored === 'system') return stored
  return 'system'
}

function syncBrowserChrome(mode: ThemeMode) {
  if (typeof document === 'undefined') return

  const color = THEME_BODY_COLORS[mode]
  document.documentElement.style.backgroundColor = color
  document.documentElement.style.colorScheme = mode
  document.documentElement.classList.toggle('dark', mode === 'dark')
  if (document.body) {
    document.body.style.backgroundColor = color
  }

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', color)
  }
}

function loadPaletteSettings(): StoredPaletteSettings {
  const stored = localStorage.getItem(PALETTE_STORAGE_KEY)
  if (!stored) {
    return { paletteId: DEFAULT_PALETTE_ID }
  }

  try {
    const parsed = JSON.parse(stored) as StoredPaletteSettings
    if (!parsed.paletteId) {
      return { paletteId: DEFAULT_PALETTE_ID }
    }
    return parsed
  } catch {
    return { paletteId: DEFAULT_PALETTE_ID }
  }
}

const themePreference = ref<ThemePreference>(loadThemePreference())
const themeMode = ref<ThemeMode>(resolveThemeMode(themePreference.value))
const paletteSettings = ref<StoredPaletteSettings>(loadPaletteSettings())

syncBrowserChrome(themeMode.value)

function persistPaletteSettings() {
  localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(paletteSettings.value))
}

function applyResolvedMode(mode: ThemeMode) {
  if (themeMode.value !== mode) {
    themeMode.value = mode
  }
  syncBrowserChrome(mode)
}

function applyThemePreference(preference: ThemePreference) {
  themePreference.value = preference
  localStorage.setItem(THEME_STORAGE_KEY, preference)
  applyResolvedMode(resolveThemeMode(preference))
}

function onSystemThemeChange() {
  if (themePreference.value !== 'system') return
  applyResolvedMode(resolveThemeMode('system'))
}

let boundMediaQuery: MediaQueryList | null = null
let unbindSystemTheme: (() => void) | null = null

function ensureSystemThemeSubscription() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return

  const mediaQuery = window.matchMedia(SYSTEM_DARK_QUERY)
  if (boundMediaQuery === mediaQuery) return

  unbindSystemTheme?.()
  boundMediaQuery = mediaQuery

  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', onSystemThemeChange)
    unbindSystemTheme = () => mediaQuery.removeEventListener('change', onSystemThemeChange)
    return
  }

  mediaQuery.addListener(onSystemThemeChange)
  unbindSystemTheme = () => mediaQuery.removeListener(onSystemThemeChange)
}

ensureSystemThemeSubscription()

function resolveActiveColors(): SemanticColors | null {
  const { paletteId, customColors } = paletteSettings.value

  if (paletteId === DEFAULT_PALETTE_ID) {
    return null
  }

  if (paletteId === CUSTOM_PALETTE_ID) {
    return cloneSemanticColors(customColors ?? DEFAULT_SEMANTIC_COLORS)
  }

  const preset = findPalettePreset(paletteId)
  return preset ? cloneSemanticColors(preset.colors) : null
}

export function useTheme() {
  ensureSystemThemeSubscription()

  const naiveTheme = computed<GlobalTheme | null>(() =>
    themeMode.value === 'dark' ? darkTheme : null,
  )

  const activeColors = computed(() => resolveActiveColors())

  const themeOverrides = computed<GlobalThemeOverrides | undefined>(() => {
    const colors = activeColors.value
    return colors ? buildThemeOverrides(colors) : undefined
  })

  const paletteId = computed(() => paletteSettings.value.paletteId)

  const customColors = computed(() =>
    cloneSemanticColors(paletteSettings.value.customColors ?? DEFAULT_SEMANTIC_COLORS),
  )

  function setThemePreference(preference: ThemePreference) {
    applyThemePreference(preference)
  }

  function setThemeMode(mode: ThemeMode) {
    applyThemePreference(mode)
  }

  function setPaletteId(id: string) {
    paletteSettings.value = {
      ...paletteSettings.value,
      paletteId: id,
    }
    persistPaletteSettings()
  }

  function setCustomColor(key: keyof SemanticColors, value: string) {
    paletteSettings.value = {
      paletteId: CUSTOM_PALETTE_ID,
      customColors: {
        ...customColors.value,
        [key]: value,
      },
    }
    persistPaletteSettings()
  }

  function resetCustomColors() {
    paletteSettings.value = {
      paletteId: CUSTOM_PALETTE_ID,
      customColors: cloneSemanticColors(DEFAULT_SEMANTIC_COLORS),
    }
    persistPaletteSettings()
  }

  return {
    themePreference,
    themeMode,
    naiveTheme,
    themeOverrides,
    paletteId,
    customColors,
    activeColors,
    setThemePreference,
    setThemeMode,
    setPaletteId,
    setCustomColor,
    resetCustomColors,
  }
}
