import type { Editor, JSONContent } from '@tiptap/core'
import { uploadFile, uploadImage } from '../api/media'

export const MEDIA_DROP_ZONE_NAME = 'mediaDropZone'

export type MediaDropKind = 'image' | 'file'

export const LINK_ATTRS = {
  target: '_blank',
  rel: 'noopener noreferrer nofollow',
}

export async function wikiMediaContent(files: Iterable<File>): Promise<JSONContent[]> {
  const nodes: JSONContent[] = []
  for (const file of files) {
    if (file.type.startsWith('image/')) {
      const uploaded = await uploadImage(file)
      nodes.push({
        type: 'image',
        attrs: { src: uploaded.url, alt: file.name },
      })
      continue
    }
    const uploaded = await uploadFile(file)
    nodes.push({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: file.name,
          marks: [{ type: 'link', attrs: { href: uploaded.url, ...LINK_ATTRS } }],
        },
      ],
    })
  }
  return nodes
}

export async function insertWikiMediaAt(
  editor: Editor,
  files: Iterable<File>,
  range?: { from: number; to: number },
): Promise<void> {
  const content = await wikiMediaContent(files)
  if (!content.length) return
  if (range) {
    editor.chain().focus().insertContentAt(range, content).run()
    return
  }
  editor.chain().focus().insertContent(content).run()
}

export async function insertWikiMedia(editor: Editor, files: Iterable<File>): Promise<void> {
  await insertWikiMediaAt(editor, files)
}

export function insertWikiMediaDropZone(editor: Editor, kind: MediaDropKind): void {
  editor
    .chain()
    .focus()
    .insertContent({
      type: MEDIA_DROP_ZONE_NAME,
      attrs: { kind },
    })
    .run()
}

export function openWikiLink(href: string): boolean {
  const raw = href.trim()
  if (!raw) return false
  try {
    const url = new URL(raw, window.location.href)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    const tab = window.open(url.href, '_blank')
    if (tab) tab.opener = null
    return tab !== null
  } catch {
    return false
  }
}
