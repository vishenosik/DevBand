import { Table } from '@tiptap/extension-table'
import type { Plugin } from '@tiptap/pm/state'
import { columnResizing, columnResizingPluginKey } from '@tiptap/pm/tables'

export const wikiTableOptions = {
  resizable: true,
  lastColumnResizable: false,
} as const

function hasColumnResizingPlugin(plugins: Plugin[]): boolean {
  return plugins.some((plugin) => plugin.spec.key === columnResizingPluginKey)
}

/**
 * TipTap registers `columnResizing` only when the editor is editable at
 * construction. Wiki documents open in reader mode, so resize would never
 * work after `setEditable(true)` or after remounting an existing document.
 * Always register the plugin when `resizable` is on; prosemirror-tables
 * ignores drag while the view is read-only.
 *
 * @see https://github.com/ueberdosis/tiptap/issues/6794
 */
export const WikiTable = Table.extend({
  addProseMirrorPlugins() {
    const plugins = this.parent?.() ?? []
    if (!this.options.resizable || hasColumnResizingPlugin(plugins)) {
      return plugins
    }

    return [
      columnResizing({
        handleWidth: this.options.handleWidth,
        cellMinWidth: this.options.cellMinWidth,
        defaultCellMinWidth: this.options.cellMinWidth,
        View: null,
        lastColumnResizable: this.options.lastColumnResizable,
      }),
      ...plugins,
    ]
  },
})
