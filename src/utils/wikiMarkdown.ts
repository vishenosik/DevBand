import type { Editor } from '@tiptap/vue-3'
import { t } from '../i18n'

const MARKDOWN_ACCEPT = '.md,.markdown,text/markdown,text/x-markdown'

export function wikiMarkdownAcceptTypes() {
  return MARKDOWN_ACCEPT
}

export function wikiMarkdownFileName(title: string): string {
  const base = title
    .trim()
    .replace(/[/\\?%*:|"<>]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 120)
  const safe = base || 'document'
  return `${safe}.md`
}

export function downloadWikiMarkdown(markdown: string, fileName: string): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.rel = 'noopener'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function readMarkdownFile(file: File): Promise<string> {
  const text = await file.text()
  if (!text.trim()) {
    throw new Error(String(t('errors.markdownEmpty')))
  }
  return text
}

export function appendMarkdownAtEnd(editor: Editor, markdown: string): void {
  const chunk = markdown.trim()
  if (!chunk) return

  const isEmpty = editor.state.doc.textContent.trim() === ''
  const payload = isEmpty ? chunk : `\n\n${chunk}`

  editor
    .chain()
    .focus('end')
    .insertContent(payload, { contentType: 'markdown' })
    .run()
}

export function getWikiEditorMarkdown(editor: Editor): string {
  return editor.getMarkdown()
}