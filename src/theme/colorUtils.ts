import type { GlobalThemeOverrides } from 'naive-ui'

export interface SemanticColors {
  primary: string
  success: string
  warning: string
  error: string
  info: string
}

function normalizeHex(hex: string): string {
  const value = hex.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    const [, r, g, b] = value.match(/^#(.)(.)(.)$/) ?? []
    return `#${r}${r}${g}${g}${b}${b}`
  }
  return '#18a058'
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHex(hex).slice(1)
  return [
    parseInt(normalized.slice(0, 2), 16),
    parseInt(normalized.slice(2, 4), 16),
    parseInt(normalized.slice(4, 6), 16),
  ]
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (value: number) => Math.max(0, Math.min(255, Math.round(value)))
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const delta = max - min
  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1))
    switch (max) {
      case rn:
        h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60
        break
      case gn:
        h = ((bn - rn) / delta + 2) * 60
        break
      default:
        h = ((rn - gn) / delta + 4) * 60
    }
  }

  return [h, s * 100, l * 100]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100
  const ln = l / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = ln - c / 2
  let rn = 0
  let gn = 0
  let bn = 0

  if (h < 60) [rn, gn, bn] = [c, x, 0]
  else if (h < 120) [rn, gn, bn] = [x, c, 0]
  else if (h < 180) [rn, gn, bn] = [0, c, x]
  else if (h < 240) [rn, gn, bn] = [0, x, c]
  else if (h < 300) [rn, gn, bn] = [x, 0, c]
  else [rn, gn, bn] = [c, 0, x]

  return [(rn + m) * 255, (gn + m) * 255, (bn + m) * 255]
}

function adjustLightness(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex)
  const [h, s, l] = rgbToHsl(r, g, b)
  const [nr, ng, nb] = hslToRgb(h, s, Math.max(0, Math.min(100, l + delta)))
  return rgbToHex(nr, ng, nb)
}

function colorVariants(base: string) {
  const color = normalizeHex(base)
  return {
    base: color,
    hover: adjustLightness(color, 6),
    pressed: adjustLightness(color, -8),
    suppl: adjustLightness(color, 10),
  }
}

function applySemanticColor(
  overrides: NonNullable<GlobalThemeOverrides['common']>,
  prefix: 'primary' | 'success' | 'warning' | 'error' | 'info',
  color: string,
) {
  const variants = colorVariants(color)
  overrides[`${prefix}Color`] = variants.base
  overrides[`${prefix}ColorHover`] = variants.hover
  overrides[`${prefix}ColorPressed`] = variants.pressed
  overrides[`${prefix}ColorSuppl`] = variants.suppl
}

export function buildThemeOverrides(colors: SemanticColors): GlobalThemeOverrides {
  const common: NonNullable<GlobalThemeOverrides['common']> = {}
  applySemanticColor(common, 'primary', colors.primary)
  applySemanticColor(common, 'success', colors.success)
  applySemanticColor(common, 'warning', colors.warning)
  applySemanticColor(common, 'error', colors.error)
  applySemanticColor(common, 'info', colors.info)
  return { common }
}

export function cloneSemanticColors(colors: SemanticColors): SemanticColors {
  return { ...colors }
}
