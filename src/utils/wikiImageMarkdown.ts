export function parseDimension(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.round(value)
  }
  if (typeof value !== 'string') return null
  const match = value.trim().match(/^(\d+(?:\.\d+)?)(px)?$/i)
  const raw = match?.[1]
  if (!raw) return null
  const n = Number.parseFloat(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n)
}

export function parseDimensionFromElement(
  element: HTMLElement,
  attr: 'width' | 'height',
): number | null {
  return parseDimension(element.getAttribute(attr)) ?? parseDimension(element.style[attr])
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
}

export function renderWikiImageMarkdown(attrs: {
  src?: unknown
  alt?: unknown
  title?: unknown
  width?: unknown
  height?: unknown
}): string {
  const src = String(attrs.src ?? '')
  const alt = String(attrs.alt ?? '')
  const title = attrs.title == null || attrs.title === '' ? '' : String(attrs.title)
  const width = parseDimension(attrs.width)
  const height = parseDimension(attrs.height)

  if (width == null && height == null) {
    const escapedTitle = title.replace(/["\\]/g, '\\$&')
    return title ? `![${alt}](${src} "${escapedTitle}")` : `![${alt}](${src})`
  }

  const parts = [`src="${escapeAttr(src)}"`]
  if (alt) parts.push(`alt="${escapeAttr(alt)}"`)
  if (title) parts.push(`title="${escapeAttr(title)}"`)
  if (width != null) parts.push(`width="${width}"`)
  if (height != null) parts.push(`height="${height}"`)
  return `<img ${parts.join(' ')}>`
}
