import Image from '@tiptap/extension-image'
import type { JSONContent, MarkdownRendererHelpers, ResizableNodeViewDirection } from '@tiptap/core'
import {
  parseDimension,
  parseDimensionFromElement,
  renderWikiImageMarkdown,
} from '../../utils/wikiImageMarkdown'

export const WIKI_IMAGE_RESIZE: {
  enabled: true
  directions: ResizableNodeViewDirection[]
  minWidth: number
  minHeight: number
  alwaysPreserveAspectRatio: boolean
} = {
  enabled: true,
  directions: ['right', 'bottom', 'bottom-right'],
  minWidth: 48,
  minHeight: 48,
  alwaysPreserveAspectRatio: true,
}

export const WikiImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => parseDimensionFromElement(element, 'width'),
        renderHTML: (attributes) => {
          const width = parseDimension(attributes.width)
          return width == null ? {} : { width: String(width) }
        },
      },
      height: {
        default: null,
        parseHTML: (element) => parseDimensionFromElement(element, 'height'),
        renderHTML: (attributes) => {
          const height = parseDimension(attributes.height)
          return height == null ? {} : { height: String(height) }
        },
      },
    }
  },
  renderMarkdown: (node: JSONContent, _helpers: MarkdownRendererHelpers) => {
    return renderWikiImageMarkdown(node.attrs ?? {})
  },
})
