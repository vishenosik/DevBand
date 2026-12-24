export const WIKI_CODE_COPIED_MESSAGE = 'Copied to clipboard'

export function wikiCodeElementFromTarget(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null
  const pre = target.closest('pre')
  if (pre instanceof HTMLElement) return pre
  const code = target.closest('code')
  if (code instanceof HTMLElement) return code
  return null
}

export function wikiCodeText(element: HTMLElement): string {
  if (element.tagName === 'PRE') {
    const inner = element.querySelector(':scope > code')
    return (inner ?? element).textContent ?? ''
  }
  return element.textContent ?? ''
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false
  if (!navigator.clipboard?.writeText) return false
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export async function copyWikiCodeFromEvent(event: Event): Promise<string | null> {
  const el = wikiCodeElementFromTarget(event.target)
  if (!el) return null
  const text = wikiCodeText(el)
  if (!text) return null
  const ok = await copyTextToClipboard(text)
  return ok ? text : null
}
