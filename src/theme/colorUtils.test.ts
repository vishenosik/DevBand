import { describe, expect, it } from 'vitest'
import { buildThemeOverrides, cloneSemanticColors } from './colorUtils'
import { DEFAULT_SEMANTIC_COLORS } from './palettes'

describe('colorUtils', () => {
  it('builds naive-ui common overrides for all semantic colors', () => {
    const overrides = buildThemeOverrides(DEFAULT_SEMANTIC_COLORS)
    const common = overrides.common!
    expect(common.primaryColor).toBe('#18a058')
    expect(common.successColor).toBe('#18a058')
    expect(common.warningColor).toBe('#f0a020')
    expect(common.errorColor).toBe('#d03050')
    expect(common.infoColor).toBe('#2080f0')
    expect(common.primaryColorHover).toMatch(/^#[0-9a-f]{6}$/i)
    expect(common.primaryColorPressed).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('normalizes three-digit hex shorthand', () => {
    const overrides = buildThemeOverrides({
      ...DEFAULT_SEMANTIC_COLORS,
      primary: '#abc',
    })
    expect(overrides.common!.primaryColor).toBe('#aabbcc')
  })

  it('cloneSemanticColors returns a shallow copy', () => {
    const copy = cloneSemanticColors(DEFAULT_SEMANTIC_COLORS)
    expect(copy).toEqual(DEFAULT_SEMANTIC_COLORS)
    expect(copy).not.toBe(DEFAULT_SEMANTIC_COLORS)
    copy.primary = '#000000'
    expect(DEFAULT_SEMANTIC_COLORS.primary).toBe('#18a058')
  })
})