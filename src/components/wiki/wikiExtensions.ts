import type { Extensions } from '@tiptap/core'
import Highlight from '@tiptap/extension-highlight'
import Placeholder from '@tiptap/extension-placeholder'
import { TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import TaskItem from '@tiptap/extension-task-item'
import TaskList from '@tiptap/extension-task-list'
import TextAlign from '@tiptap/extension-text-align'
import { Markdown } from '@tiptap/markdown'
import StarterKit from '@tiptap/starter-kit'
import { WikiTable, wikiTableOptions } from '../../utils/wikiTable'
import { MediaDropZone } from './mediaDropZone'
import { WikiDetails, WikiDetailsContent, WikiDetailsSummary } from './wikiDetails'
import { WikiImage, WIKI_IMAGE_RESIZE } from './wikiImage'

export function createWikiEditorExtensions(options?: {
  mediaDropZone?: boolean
  placeholder?: string | (() => string)
}): Extensions {
  const includeMediaDropZone = options?.mediaDropZone !== false

  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: {
        openOnClick: false,
        enableClickSelection: true,
        autolink: true,
        defaultProtocol: 'https',
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer nofollow',
        },
      },
    }),
    Placeholder.configure({
      placeholder: options?.placeholder ?? 'Начните писать…',
    }),
    Highlight,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    TaskList,
    TaskItem.configure({ nested: true }),
    WikiImage.configure({
      inline: false,
      allowBase64: false,
      resize: WIKI_IMAGE_RESIZE,
    }),
    ...(includeMediaDropZone ? [MediaDropZone] : []),
    WikiTable.configure(wikiTableOptions),
    TableRow,
    TableHeader,
    TableCell,
    WikiDetails,
    WikiDetailsSummary,
    WikiDetailsContent,
    Markdown,
  ]
}
