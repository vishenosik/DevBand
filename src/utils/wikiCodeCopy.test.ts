import { afterEach, describe, expect, it, vi } from 'vitest'
import en from '../i18n/locales/en'
import {
  WIKI_CODE_COPIED_MESSAGE,
  copyTextToClipboard,
  copyWikiCodeFromEvent,
  wikiCodeElementFromTarget,
  wikiCodeText,
} from './wikiCodeCopy'

function codeBlock(source: string) {
  const pre = document.createElement('pre')
  const code = document.createElement('code')
  code.textContent = source
  pre.append(code)
  document.body.append(pre)
  return { pre, code }
}

function inlineCode(source: string) {
  const p = document.createElement('p')
  p.append('use ')
  const code = document.createElement('code')
  code.textContent = source
  p.append(code)
  document.body.append(p)
  return { p, code }
}

afterEach(() => {
  document.body.replaceChildren()
  window.getSelection()?.removeAllRanges()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('wikiCodeCopy', () => {
  it('uses a stable copied toast string', () => {
    expect(WIKI_CODE_COPIED_MESSAGE).toBe('Copied to clipboard')
    expect(en.wiki.copiedToClipboard).toBe(WIKI_CODE_COPIED_MESSAGE)
  })

  describe('wikiCodeElementFromTarget', () => {
    it('resolves a code block from an inner code node', () => {
      const { pre, code } = codeBlock('const n = 1')
      expect(wikiCodeElementFromTarget(code)).toBe(pre)
    })

    it('resolves inline code when there is no pre wrapper', () => {
      const { code } = inlineCode('wikiCodeText')
      expect(wikiCodeElementFromTarget(code)).toBe(code)
    })

    it('ignores non-code targets', () => {
      const p = document.createElement('p')
      p.textContent = 'hello'
      document.body.append(p)
      expect(wikiCodeElementFromTarget(p)).toBeNull()
    })
  })

  describe('wikiCodeText', () => {
    it('copies the code node text without the pre wrapper', () => {
      const { pre } = codeBlock('line 1\nline 2')
      expect(wikiCodeText(pre)).toBe('line 1\nline 2')
    })

    it('copies only the inline snippet', () => {
      const { code } = inlineCode('npm test')
      expect(wikiCodeText(code)).toBe('npm test')
    })
  })

  describe('copyTextToClipboard', () => {
    it('writes the given text', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      vi.stubGlobal('navigator', { clipboard: { writeText } })
      await expect(copyTextToClipboard('foo')).resolves.toBe(true)
      expect(writeText).toHaveBeenCalledWith('foo')
    })

    it('does not write empty text', async () => {
      const writeText = vi.fn()
      vi.stubGlobal('navigator', { clipboard: { writeText } })
      await expect(copyTextToClipboard('')).resolves.toBe(false)
      expect(writeText).not.toHaveBeenCalled()
    })
  })

  describe('copyWikiCodeFromEvent', () => {
    it('copies a code block from a click on inner text', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      vi.stubGlobal('navigator', { clipboard: { writeText } })
      const { code } = codeBlock('printf("hi")')
      const event = new MouseEvent('click', { bubbles: true })
      Object.defineProperty(event, 'target', { value: code })
      await expect(copyWikiCodeFromEvent(event)).resolves.toBe('printf("hi")')
      expect(writeText).toHaveBeenCalledWith('printf("hi")')
    })
  })
})
