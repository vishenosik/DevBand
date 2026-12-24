import { intlLocale } from '../i18n/dates'

const EMPTY_DATE_LABEL = '—'

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return EMPTY_DATE_LABEL
  const date = new Date(iso)
  // GraphQL serializes unset times as null; WebSocket may send Go zero time (year 1).
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2) return EMPTY_DATE_LABEL
  return date.toLocaleString(intlLocale())
}
