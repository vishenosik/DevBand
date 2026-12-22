import { Editor } from '@tiptap/core'
import type { JSONContent } from '@tiptap/core'
import { columnResizingPluginKey } from '@tiptap/pm/tables'
import { afterEach, describe, expect, it } from 'vitest'
import { createWikiEditorExtensions } from './wikiExtensions'

const editors: Editor[] = []

function createEditor(content?: ContentInput) {
  const editor = new Editor({
    extensions: createWikiEditorExtensions({ mediaDropZone: false }),
    content: content?.value ?? { type: 'doc', content: [{ type: 'paragraph' }] },
    contentType: content?.type,
    editable: true,
  })
  editors.push(editor)
  return editor
}

type ContentInput = { value: string; type: 'markdown' | 'html' } | { value: JSONContent; type?: 'json' }

function findNode(doc: JSONContent, type: string): JSONContent | null {
  if (doc.type === type) return doc
  for (const child of doc.content ?? []) {
    const found = findNode(child, type)
    if (found) return found
  }
  return null
}

afterEach(() => {
  while (editors.length) {
    editors.pop()?.destroy()
  }
})

describe('wiki image resize persistence', () => {
  it('stores width and height on the image node JSON', () => {
    const editor = createEditor({
      value: {
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'https://cdn.example/a.png', alt: 'pic', width: 320, height: 180 },
          },
        ],
      },
    })

    const image = findNode(editor.getJSON(), 'image')
    expect(image?.attrs?.width).toBe(320)
    expect(image?.attrs?.height).toBe(180)
    expect(editor.getHTML()).toContain('width="320"')
    expect(editor.getHTML()).toContain('height="180"')
  })

  it('exports sized images as HTML so markdown reload keeps size', () => {
    const editor = createEditor({
      value: {
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'https://cdn.example/a.png', alt: 'pic', width: 240, height: 120 },
          },
        ],
      },
    })

    const markdown = editor.getMarkdown()
    expect(markdown).toContain('<img')
    expect(markdown).toContain('width="240"')
    expect(markdown).toContain('height="120"')

    const reloaded = createEditor({ value: markdown, type: 'markdown' })
    const image = findNode(reloaded.getJSON(), 'image')
    expect(image?.attrs?.src).toBe('https://cdn.example/a.png')
    expect(image?.attrs?.width).toBe(240)
    expect(image?.attrs?.height).toBe(120)
  })

  it('parses HTML img width from markdown/HTML', () => {
    const editor = createEditor({
      value: '<p><img src="https://cdn.example/b.png" alt="b" width="160" height="80"></p>',
      type: 'html',
    })
    const image = findNode(editor.getJSON(), 'image')
    expect(image?.attrs?.width).toBe(160)
    expect(image?.attrs?.height).toBe(80)
  })
})

describe('wiki spoilers', () => {
  it('wraps the current block in a details node from the toolbar command', () => {
    const editor = createEditor({
      value: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'secret' }] }] },
    })
    editor.commands.setDetails()

    const details = findNode(editor.getJSON(), 'details')
    expect(details).toBeTruthy()
    expect(findNode(details!, 'detailsSummary')).toBeTruthy()
    expect(findNode(details!, 'detailsContent')?.content?.[0]).toMatchObject({
      type: 'paragraph',
    })
    expect(editor.getHTML()).toContain('data-type="details"')
  })

  it('exports spoilers as HTML details/summary and reloads them', () => {
    const editor = createEditor({
      value: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hidden table' }] }] },
    })
    editor.commands.setDetails()
    editor.commands.insertContentAt(2, 'Hidden')

    const markdown = editor.getMarkdown()
    expect(markdown).toContain('<details>')
    expect(markdown).toContain('<summary>')
    expect(markdown).toContain('</details>')

    const reloaded = createEditor({ value: markdown, type: 'markdown' })
    expect(findNode(reloaded.getJSON(), 'details')).toBeTruthy()
    expect(findNode(reloaded.getJSON(), 'detailsSummary')).toBeTruthy()
  })

  it('imports GitHub-style HTML details including tables', () => {
    const editor = createEditor({
      value: `<details>
<summary>More</summary>
<p>note</p>
<table><tbody><tr><td>cell</td></tr></tbody></table>
</details>`,
      type: 'html',
    })

    const details = findNode(editor.getJSON(), 'details')
    expect(details).toBeTruthy()
    expect(findNode(details!, 'detailsSummary')?.content?.[0]).toMatchObject({ text: 'More' })
    expect(findNode(details!, 'table')).toBeTruthy()
    expect(editor.getJSON()).toEqual(createEditor({ value: editor.getJSON() }).getJSON())
  })

  it('imports :::spoiler markdown fences', () => {
    const editor = createEditor({
      value: ':::spoiler Checklist\n\n- one\n- two\n\n:::\n',
      type: 'markdown',
    })

    const details = findNode(editor.getJSON(), 'details')
    expect(details).toBeTruthy()
    expect(findNode(details!, 'detailsSummary')?.content?.[0]).toMatchObject({ text: 'Checklist' })
    expect(findNode(details!, 'detailsContent')).toBeTruthy()
  })

  it('renders a spoiler toggle that works in the editor DOM', () => {
    const root = document.createElement('div')
    document.body.append(root)
    const editor = new Editor({
      element: root,
      extensions: createWikiEditorExtensions({ mediaDropZone: false }),
      content: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'secret' }] }],
      },
      editable: true,
    })
    editors.push(editor)
    editor.commands.setDetails()

    const details = root.querySelector('[data-type="details"]')
    const toggle = details?.querySelector('button')
    expect(details).toBeTruthy()
    expect(toggle?.getAttribute('aria-label')).toBe('Развернуть спойлер')
    toggle?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(details?.classList.contains('is-open')).toBe(true)
    root.remove()
  })
})

describe('wiki image resize handles', () => {
  it('attaches table-like resize handles on editable images', () => {
    const root = document.createElement('div')
    document.body.append(root)
    const editor = new Editor({
      element: root,
      extensions: createWikiEditorExtensions({ mediaDropZone: false }),
      content: {
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'https://cdn.example/a.png', alt: 'pic', width: 200, height: 100 },
          },
        ],
      },
      editable: true,
    })
    editors.push(editor)

    expect(root.querySelector('[data-resize-handle="right"]')).toBeTruthy()
    expect(root.querySelector('[data-resize-handle="bottom"]')).toBeTruthy()
    expect(root.querySelector('[data-resize-handle="bottom-right"]')).toBeTruthy()
    expect(root.querySelector('[data-resize-handle="bottom"]')?.getAttribute('style')).toMatch(
      /bottom:\s*0px/,
    )

    editor.setEditable(false)
    editor.commands.setContent(editor.getJSON())
    expect(root.querySelector('[data-resize-handle]')).toBeNull()
    root.remove()
  })

  it('shows image handles after switching from reader to edit without remounting', () => {
    const root = document.createElement('div')
    document.body.append(root)
    const editor = new Editor({
      element: root,
      extensions: createWikiEditorExtensions({ mediaDropZone: false }),
      content: {
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'https://cdn.example/a.png', alt: 'pic', width: 200, height: 100 },
          },
        ],
      },
      editable: false,
    })
    editors.push(editor)
    editor.commands.focus()
    expect(root.querySelector('[data-resize-handle]')).toBeNull()

    editor.setEditable(true)
    expect(root.querySelector('[data-resize-handle="right"]')).toBeTruthy()
    expect(root.querySelector('[data-resize-handle="bottom"]')).toBeTruthy()
    root.remove()
  })
})

describe('wiki table editing', () => {
  it('registers column resizing when the editor starts in reader mode', () => {
    const editor = new Editor({
      extensions: createWikiEditorExtensions({ mediaDropZone: false }),
      editable: false,
    })
    editors.push(editor)

    expect(columnResizingPluginKey.getState(editor.state)).toBeDefined()

    editor.setEditable(true)
    expect(columnResizingPluginKey.getState(editor.state)).toBeDefined()
  })

  it('lets cells be edited after switching from reader to edit mode', () => {
    const editor = new Editor({
      extensions: createWikiEditorExtensions({ mediaDropZone: false }),
      editable: false,
    })
    editors.push(editor)
    editor.setEditable(true)

    expect(editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: true })).toBe(true)
    expect(editor.isActive('table')).toBe(true)
    expect(editor.commands.insertContent('cell text')).toBe(true)
    expect(editor.getText()).toContain('cell text')
  })
})
