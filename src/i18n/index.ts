import { createI18n } from 'vue-i18n'
import { applyLocale, initLocale, onLocaleChange, type AppLocale } from './locale'
import en, { type LocaleMessages } from './locales/en'
import ru from './locales/ru'

export type MessageSchema = LocaleMessages<typeof en>

const locale = initLocale()

export const i18n = createI18n<[MessageSchema], AppLocale, false>({
  legacy: false,
  globalInjection: true,
  locale,
  fallbackLocale: 'en',
  messages: {
    en: en as MessageSchema,
    ru,
  },
})

onLocaleChange((next) => {
  i18n.global.locale.value = next
})

type TranslateFn = {
  (key: string): string
  (key: string, plural: number): string
  (key: string, values: Record<string, unknown>): string
}

export const t: TranslateFn = ((
  key: string,
  arg?: number | Record<string, unknown>,
) => {
  if (typeof arg === 'number') {
    return String(i18n.global.t(key, arg))
  }
  if (arg) {
    return String(i18n.global.t(key, arg))
  }
  return String(i18n.global.t(key))
}) as TranslateFn

export function fallbackError(err: unknown, key: string): string {
  return err instanceof Error ? err.message : t(key)
}

export function syncI18nLocale(next: AppLocale) {
  applyLocale(next)
}
