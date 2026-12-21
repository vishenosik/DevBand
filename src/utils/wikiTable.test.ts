import { Editor } from '@tiptap/core'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import { Markdown } from '@tiptap/markdown'
import { columnResizingPluginKey } from '@tiptap/pm/tables'
import StarterKit from '@tiptap/starter-kit'
import { afterEach, describe, expect, it } from 'vitest'
import { appendMarkdownAtEnd } from './wikiMarkdown'
import { WikiTable, wikiTableOptions } from './wikiTable'

const MARKDOWN_TABLE = `| Name | Status |
| --- | --- |
| API | up |
| Wiki | down |
`

function createEditor(options: {
  editable: boolean
  table?: typeof WikiTable | typeof Table
  content?: string
}) {
  const TableExtension = options.table ?? WikiTable
  return new Editor({
    editable: options.editable,
    content: options.content,
    extensions: [
      StarterKit,
      TableExtension.configure(wikiTableOptions),
      TableRow,
      TableHeader,
      TableCell,
      Markdown,
    ],
  })
}

function hasColumnResizing(editor: Editor): boolean {
  return columnResizingPluginKey.getState(editor.state) !== undefined
}

function jsonHasTable(editor: Editor): boolean {
  const json = JSON.stringify(editor.getJSON())
  return json.includes('"type":"table"')
}

describe('WikiTable', () => {
  let editor: Editor | null = null

  afterEach(() => {
    editor?.destroy()
    editor = null
  })

  it('registers column resizing even when the editor starts read-only', () => {
    editor = createEditor({ editable: false, table: WikiTable })
    expect(hasColumnResizing(editor)).toBe(true)

    editor.setEditable(true)
    expect(hasColumnResizing(editor)).toBe(true)
  })

  it('keeps column resizing after setContent from a markdown table', () => {
    editor = createEditor({ editable: false, table: WikiTable })
    editor.setEditable(true)
    appendMarkdownAtEnd(editor, MARKDOWN_TABLE)

    expect(jsonHasTable(editor)).toBe(true)
    expect(hasColumnResizing(editor)).toBe(true)
  })

  it('keeps column resizing after remounting saved table JSON', () => {
    editor = createEditor({ editable: true, table: WikiTable })
    editor.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true })
    const json = editor.getJSON()
    editor.destroy()

    editor = createEditor({ editable: false, table: WikiTable })
    editor.commands.setContent(json, { emitUpdate: false })
    editor.setEditable(true)

    expect(jsonHasTable(editor)).toBe(true)
    expect(hasColumnResizing(editor)).toBe(true)
  })

  it('does not register column resizing twice when created editable', () => {
    editor = createEditor({ editable: true, table: WikiTable })
    const matches = editor.state.plugins.filter(
      (plugin) => plugin.spec.key === columnResizingPluginKey,
    )
    expect(matches).toHaveLength(1)
  })

  it('stock Table does not register column resizing when created read-only', () => {
    editor = createEditor({ editable: false, table: Table })
    expect(hasColumnResizing(editor)).toBe(false)

    editor.setEditable(true)
    expect(hasColumnResizing(editor)).toBe(false)
  })
})
