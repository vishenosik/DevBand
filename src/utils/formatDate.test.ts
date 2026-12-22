import { describe, expect, it } from 'vitest'
import { intlLocale } from '../i18n/dates'
import { formatDate } from './formatDate'

describe('formatDate', () => {
  it('returns em dash for missing or invalid values', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate(undefined)).toBe('—')
    expect(formatDate('')).toBe('—')
    expect(formatDate('not-a-date')).toBe('—')
  })

  it('treats Go zero time and pre-epoch dates as empty', () => {
    expect(formatDate('0001-01-01T00:00:00Z')).toBe('—')
    expect(formatDate('0000-12-31T00:00:00Z')).toBe('—')
  })

  it('formats real instants with the active locale', () => {
    const iso = '2024-06-15T12:00:00.000Z'
    expect(formatDate(iso)).toBe(new Date(iso).toLocaleString(intlLocale()))
  })
})