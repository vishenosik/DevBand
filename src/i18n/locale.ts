export const APP_LOCALES = ['en', 'ru'] as const

export type AppLocale = (typeof APP_LOCALES)[number]

/** Matches API Gateway `pkg/i18n`: English is the default fallback. */
export const DEFAULT_LOCALE: AppLocale = 'en'

export const LOCALE_STORAGE_KEY = 'devband-locale'

export type LocalePreference = 'system' | AppLocale

export const LOCALE_NATIVE_NAMES: Record<AppLocale, string> = {
  en: 'English',
  ru: 'Русский',
}

const listeners = new Set<(locale: AppLocale) => void>()

let currentLocale: AppLocale | null = null

export function isAppLocale(value: string | null | undefined): value is AppLocale {
  return value === 'en' || value === 'ru'
}

export function isLocalePreference(value: string | null | undefined): value is LocalePreference {
  return value === 'system' || isAppLocale(value)
}

export function matchBrowserLocale(languages: readonly string[] = []): AppLocale {
  for (const raw of languages) {
    const base = raw.trim().split(/[-_]/)[0]?.toLowerCase()
    if (base === 'ru') return 'ru'
    if (base === 'en') return 'en'
  }
  return DEFAULT_LOCALE
}

export function getBrowserLanguages(): string[] {
  if (typeof navigator === 'undefined') return []
  if (navigator.languages?.length) return [...navigator.languages]
  if (navigator.language) return [navigator.language]
  return []
}

export function readLocalePreference(): LocalePreference {
  if (typeof localStorage === 'undefined') return 'system'
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (isLocalePreference(stored)) return stored
  } catch {
    // Private mode / blocked storage.
  }
  return 'system'
}

export function resolveLocale(
  preference: LocalePreference = readLocalePreference(),
  languages: readonly string[] = getBrowserLanguages(),
): AppLocale {
  if (preference !== 'system') return preference
  return matchBrowserLocale(languages)
}

export function getActiveLocale(): AppLocale {
  if (currentLocale == null) {
    currentLocale = resolveLocale()
  }
  return currentLocale
}

export function applyLocale(locale: AppLocale) {
  currentLocale = locale
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
  listeners.forEach((fn) => fn(locale))
}

export function onLocaleChange(fn: (locale: AppLocale) => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function persistLocalePreference(preference: LocalePreference): AppLocale {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, preference)
    } catch {
      // Ignore quota / private-mode failures; in-memory locale still updates.
    }
  }
  const locale = resolveLocale(preference, getBrowserLanguages())
  applyLocale(locale)
  return locale
}

export function initLocale(): AppLocale {
  const locale = resolveLocale()
  applyLocale(locale)
  return locale
}
