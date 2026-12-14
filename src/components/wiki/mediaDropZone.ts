import { mergeAttributes, Node } from '@tiptap/core'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import { MEDIA_DROP_ZONE_NAME, type MediaDropKind } from '../../utils/wikiMedia'
import WikiMediaDropZone from './WikiMediaDropZone.vue'

export type { MediaDropKind }

export const MediaDropZone = Node.create({
  name: MEDIA_DROP_ZONE_NAME,
  group: 'block',
  atom: true,
  draggable: false,
  selectable: true,
  addAttributes() {
    return {
      kind: {
        default: 'file' satisfies MediaDropKind,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute('data-kind') === 'image' ? 'image' : 'file',
        renderHTML: (attributes: { kind?: MediaDropKind }) => ({
          'data-kind': attributes.kind === 'image' ? 'image' : 'file',
        }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'div[data-type="media-drop-zone"]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-type': 'media-drop-zone' }, HTMLAttributes)]
  },
  addNodeView() {
    return VueNodeViewRenderer(WikiMediaDropZone)
  },
})
