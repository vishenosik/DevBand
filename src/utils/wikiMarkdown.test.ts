import type { Editor } from '@tiptap/vue-3'
import { describe, expect, it, vi } from 'vitest'
import {
  appendMarkdownAtEnd,
  readMarkdownFile,
  wikiMarkdownAcceptTypes,
  wikiMarkdownFileName,
} from './wikiMarkdown'

describe('wikiMarkdown', () => {
  it('exposes markdown file accept types', () => {
    expect(wikiMarkdownAcceptTypes()).toContain('.md')
  })

  describe('wikiMarkdownFileName', () => {
    it('sanitizes title and appends .md extension', () => {
      expect(wikiMarkdownFileName('  Foo / Bar  ')).toBe('Foo Bar.md')
      expect(wikiMarkdownFileName('bad:chars?*%')).toBe('badchars.md')
    })

    it('falls back to document.md when title is empty after sanitization', () => {
      expect(wikiMarkdownFileName('   ')).toBe('document.md')
      expect(wikiMarkdownFileName('///')).toBe('document.md')
    })

    it('truncates long titles', () => {
      const long = 'a'.repeat(200)
      expect(wikiMarkdownFileName(long).length).toBeLessThanOrEqual(123)
      expect(wikiMarkdownFileName(long).endsWith('.md')).toBe(true)
    })
  })

  describe('readMarkdownFile', () => {
    it('returns trimmed file text', async () => {
      const file = new File(['# Hello\n'], 'note.md', { type: 'text/markdown' })
      await expect(readMarkdownFile(file)).resolves.toBe('# Hello\n')
    })

    it('rejects empty files', async () => {
      const file = new File(['   \n'], 'empty.md', { type: 'text/markdown' })
      await expect(readMarkdownFile(file)).rejects.toThrow('File is empty')
    })
  })

  describe('appendMarkdownAtEnd', () => {
    function createEditor(textContent: string) {
      const run = vi.fn()
      const chain = {
        focus: vi.fn().mockReturnThis(),
        insertContent: vi.fn().mockReturnThis(),
        run,
      }
      const editor = {
        state: { doc: { textContent } },
        chain: () => chain,
      } as unknown as Editor
      return { editor, chain, run }
    }

    it('does nothing for blank markdown', () => {
      const { editor, run } = createEditor('')
      appendMarkdownAtEnd(editor, '   ')
      expect(run).not.toHaveBeenCalled()
    })

    it('inserts markdown without leading breaks on empty document', () => {
      const { editor, chain, run } = createEditor('')
      appendMarkdownAtEnd(editor, '## Title')
      expect(chain.insertContent).toHaveBeenCalledWith('## Title', { contentType: 'markdown' })
      expect(run).toHaveBeenCalled()
    })

    it('prepends paragraph break when document already has text', () => {
      const { editor, chain } = createEditor('existing')
      appendMarkdownAtEnd(editor, 'more')
      expect(chain.insertContent).toHaveBeenCalledWith('\n\nmore', { contentType: 'markdown' })
    })
  })
})