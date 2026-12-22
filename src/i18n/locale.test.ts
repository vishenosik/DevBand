import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  getActiveLocale,
  matchBrowserLocale,
  persistLocalePreference,
  readLocalePreference,
  resolveLocale,
} from './locale'
import en from './locales/en'
import ru from './locales/ru'

function flattenKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value == null) {
    return prefix ? [prefix] : []
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof child === 'object' && child != null) {
      return flattenKeys(child, path)
    }
    return [path]
  })
}

describe('matchBrowserLocale', () => {
  it('maps English and Russian tags like the API gateway', () => {
    expect(matchBrowserLocale(['en'])).toBe('en')
    expect(matchBrowserLocale(['en-US'])).toBe('en')
    expect(matchBrowserLocale(['en-GB'])).toBe('en')
    expect(matchBrowserLocale(['ru'])).toBe('ru')
    expect(matchBrowserLocale(['ru-RU'])).toBe('ru')
  })

  it('falls back to English for unsupported or empty languages', () => {
    expect(matchBrowserLocale([])).toBe(DEFAULT_LOCALE)
    expect(matchBrowserLocale(['fr'])).toBe('en')
    expect(matchBrowserLocale(['de-DE'])).toBe('en')
  })

  it('uses the first supported language in the list', () => {
    expect(matchBrowserLocale(['fr', 'ru-RU', 'en'])).toBe('ru')
    expect(matchBrowserLocale(['en-US', 'ru'])).toBe('en')
  })
})

describe('resolveLocale', () => {
  it('honors an explicit override over the browser', () => {
    expect(resolveLocale('ru', ['en-US'])).toBe('ru')
    expect(resolveLocale('en', ['ru-RU'])).toBe('en')
  })

  it('follows the browser when preference is system', () => {
    expect(resolveLocale('system', ['ru-RU'])).toBe('ru')
    expect(resolveLocale('system', ['de'])).toBe('en')
  })
})

describe('locale preference persistence', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    localStorage.clear()
    persistLocalePreference('system')
  })

  it('stores the override and resolves it as the active locale', () => {
    expect(readLocalePreference()).toBe('system')
    persistLocalePreference('ru')
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('ru')
    expect(readLocalePreference()).toBe('ru')
    expect(getActiveLocale()).toBe('ru')
  })

  it('can return to the browser language', () => {
    persistLocalePreference('en')
    persistLocalePreference('system')
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('system')
    expect(readLocalePreference()).toBe('system')
  })
})

describe('locale catalogs', () => {
  it('keeps English and Russian keys in sync', () => {
    expect(flattenKeys(ru).sort()).toEqual(flattenKeys(en).sort())
  })

  it('compiles every English and Russian message', () => {
    const i18n = createI18n({
      legacy: false,
      locale: 'en',
      messages: { en, ru },
    })

    for (const locale of ['en', 'ru'] as const) {
      i18n.global.locale.value = locale
      const catalog = locale === 'en' ? en : ru
      for (const { path, message } of flattenMessages(catalog)) {
        const params = interpolationParams(message)
        expect(() => i18n.global.t(path, params), `${locale}:${path}`).not.toThrow()
      }
    }
  })
})

function flattenMessages(
  value: unknown,
  prefix = '',
): { path: string; message: string }[] {
  if (typeof value === 'string') {
    return prefix ? [{ path: prefix, message: value }] : []
  }
  if (typeof value !== 'object' || value == null) return []
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return flattenMessages(child, path)
  })
}

function interpolationParams(message: string): Record<string, string> {
  const params: Record<string, string> = {}
  for (const match of message.matchAll(/\{(\w+)\}/g)) {
    params[match[1]!] = 'x'
  }
  return params
}
