import type { Editor } from '@tiptap/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { uploadFile, uploadImage } from '../api/media'
import { insertWikiMediaAt, openWikiLink, wikiMediaContent } from './wikiMedia'

vi.mock('../api/media', () => ({
  uploadImage: vi.fn(),
  uploadFile: vi.fn(),
}))

describe('wikiMedia', () => {
  beforeEach(() => {
    vi.mocked(uploadImage).mockReset()
    vi.mocked(uploadFile).mockReset()
  })

  describe('wikiMediaContent', () => {
    it('builds image nodes for image files', async () => {
      vi.mocked(uploadImage).mockResolvedValue({ url: 'https://cdn.example/img.png' })
      const file = new File(['x'], 'pic.png', { type: 'image/png' })
      const nodes = await wikiMediaContent([file])
      expect(nodes).toEqual([
        {
          type: 'image',
          attrs: { src: 'https://cdn.example/img.png', alt: 'pic.png' },
        },
      ])
      expect(uploadImage).toHaveBeenCalledWith(file)
    })

    it('builds linked text paragraph for non-image files', async () => {
      vi.mocked(uploadFile).mockResolvedValue({ url: 'https://cdn.example/doc.pdf' })
      const file = new File(['x'], 'doc.pdf', { type: 'application/pdf' })
      const nodes = await wikiMediaContent([file])
      expect(nodes[0]?.type).toBe('paragraph')
      const text = nodes[0]?.content?.[0]
      expect(text?.text).toBe('doc.pdf')
      expect(text?.marks?.[0]?.attrs?.href).toBe('https://cdn.example/doc.pdf')
    })
  })

  describe('insertWikiMediaAt', () => {
    it('inserts at range when provided', async () => {
      vi.mocked(uploadImage).mockResolvedValue({ url: 'https://cdn.example/a.png' })
      const run = vi.fn()
      const chain = {
        focus: vi.fn().mockReturnThis(),
        insertContentAt: vi.fn().mockReturnThis(),
        insertContent: vi.fn().mockReturnThis(),
        run,
      }
      const editor = { chain: () => chain } as unknown as Editor
      const file = new File(['x'], 'a.png', { type: 'image/png' })
      await insertWikiMediaAt(editor, [file], { from: 1, to: 2 })
      expect(chain.insertContentAt).toHaveBeenCalled()
      expect(chain.insertContent).not.toHaveBeenCalled()
      expect(run).toHaveBeenCalled()
    })
  })

  describe('openWikiLink', () => {
    it('rejects empty and non-http(s) URLs', () => {
      expect(openWikiLink('')).toBe(false)
      expect(openWikiLink('javascript:alert(1)')).toBe(false)
    })

    it('opens http(s) links in a new tab', () => {
      const open = vi.spyOn(window, 'open').mockReturnValue({ opener: 'x' } as Window)
      expect(openWikiLink('https://example.com/wiki')).toBe(true)
      expect(open).toHaveBeenCalledWith('https://example.com/wiki', '_blank')
      open.mockRestore()
    })
  })
})