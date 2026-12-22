import { enUS, ru } from 'date-fns/locale'
import { getActiveLocale } from './locale'

export function dateFnsLocale() {
  return getActiveLocale() === 'ru' ? ru : enUS
}

export function intlLocale() {
  return getActiveLocale() === 'ru' ? 'ru-RU' : 'en-US'
}

export function collatorLocale() {
  return getActiveLocale() === 'ru' ? 'ru' : 'en'
}

export function dateTimePickerFormat() {
  return getActiveLocale() === 'ru' ? 'dd.MM.yyyy HH:mm' : 'yyyy-MM-dd HH:mm'
}

export function chartTimeFormats() {
  if (getActiveLocale() === 'ru') {
    return {
      tooltipFormat: 'dd.MM.yyyy HH:mm',
      displayFormats: {
        minute: 'HH:mm',
        hour: 'HH:mm',
        day: 'dd.MM',
      },
    }
  }
  return {
    tooltipFormat: 'yyyy-MM-dd HH:mm',
    displayFormats: {
      minute: 'HH:mm',
      hour: 'HH:mm',
      day: 'MMM d',
    },
  }
}
