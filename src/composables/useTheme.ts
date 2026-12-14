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

const THEME_STORAGE_KEY = 'devband-theme'
const PALETTE_STORAGE_KEY = 'devband-palette'

/** Matches Naive UI default common.bodyColor for light / dark themes. */
export const THEME_BODY_COLORS = {
  light: '#ffffff',
  dark: '#101014',
} as const

interface StoredPaletteSettings {
  paletteId: string
  customColors?: SemanticColors
}

function loadThemeMode(): ThemeMode {
  const stored = localStorage.getItem(THEME_STORAGE_KEY)
  if (stored === 'dark' || stored === 'light') return stored
  return 'light'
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

const themeMode = ref<ThemeMode>(loadThemeMode())
const paletteSettings = ref<StoredPaletteSettings>(loadPaletteSettings())

syncBrowserChrome(themeMode.value)

function persistPaletteSettings() {
  localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(paletteSettings.value))
}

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

  function setThemeMode(mode: ThemeMode) {
    themeMode.value = mode
    localStorage.setItem(THEME_STORAGE_KEY, mode)
    syncBrowserChrome(mode)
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
    themeMode,
    naiveTheme,
    themeOverrides,
    paletteId,
    customColors,
    activeColors,
    setThemeMode,
    setPaletteId,
    setCustomColor,
    resetCustomColors,
  }
}
