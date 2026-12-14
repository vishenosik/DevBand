import type { SemanticColors } from './colorUtils'

export const DEFAULT_PALETTE_ID = 'default'
export const CUSTOM_PALETTE_ID = 'custom'

export interface PalettePreset {
  id: string
  label: string
  colors: SemanticColors
}

export const DEFAULT_SEMANTIC_COLORS: SemanticColors = {
  primary: '#18a058',
  success: '#18a058',
  warning: '#f0a020',
  error: '#d03050',
  info: '#2080f0',
}

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: DEFAULT_PALETTE_ID,
    label: 'По умолчанию',
    colors: DEFAULT_SEMANTIC_COLORS,
  },
  {
    id: 'blue',
    label: 'Синяя',
    colors: {
      primary: '#2080f0',
      success: '#18a058',
      warning: '#f0a020',
      error: '#d03050',
      info: '#4098fc',
    },
  },
  {
    id: 'purple',
    label: 'Фиолетовая',
    colors: {
      primary: '#7c3aed',
      success: '#16a34a',
      warning: '#ea580c',
      error: '#dc2626',
      info: '#6366f1',
    },
  },
  {
    id: 'rose',
    label: 'Розовая',
    colors: {
      primary: '#e11d48',
      success: '#059669',
      warning: '#d97706',
      error: '#be123c',
      info: '#0284c7',
    },
  },
  {
    id: 'teal',
    label: 'Бирюзовая',
    colors: {
      primary: '#0d9488',
      success: '#059669',
      warning: '#ca8a04',
      error: '#dc2626',
      info: '#0891b2',
    },
  },
  {
    id: 'amber',
    label: 'Янтарная',
    colors: {
      primary: '#d97706',
      success: '#16a34a',
      warning: '#f59e0b',
      error: '#dc2626',
      info: '#2563eb',
    },
  },
]

export const SEMANTIC_COLOR_FIELDS: Array<{
  key: keyof SemanticColors
  label: string
}> = [
  { key: 'primary', label: 'Основной' },
  { key: 'success', label: 'Успех' },
  { key: 'warning', label: 'Предупреждение' },
  { key: 'error', label: 'Ошибка' },
  { key: 'info', label: 'Информация' },
]

export function findPalettePreset(id: string): PalettePreset | undefined {
  return PALETTE_PRESETS.find((preset) => preset.id === id)
}
