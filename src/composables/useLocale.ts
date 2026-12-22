import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  APP_LOCALES,
  LOCALE_NATIVE_NAMES,
  getBrowserLanguages,
  matchBrowserLocale,
  persistLocalePreference,
  readLocalePreference,
  type AppLocale,
  type LocalePreference,
} from '../i18n/locale'

export function useLocale() {
  const { locale } = useI18n()
  const preference = ref<LocalePreference>(readLocalePreference())

  const browserLocale = computed(() => matchBrowserLocale(getBrowserLanguages()))
  const resolvedLocale = computed(() => locale.value as AppLocale)

  function setPreference(next: LocalePreference) {
    preference.value = next
    persistLocalePreference(next)
  }

  return {
    preference,
    browserLocale,
    resolvedLocale,
    setPreference,
    locales: APP_LOCALES,
    nativeNames: LOCALE_NATIVE_NAMES,
  }
}
