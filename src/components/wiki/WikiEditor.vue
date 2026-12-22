<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { fallbackError } from '../../i18n'
import type { JSONContent } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { useMessage, useThemeVars } from 'naive-ui'
import { useMobileLayout } from '../../composables/useMobileLayout'
import { useVirtualKeyboard } from '../../composables/useVirtualKeyboard'
import { WIKI_EDITOR_TOOLBAR_HOST_ID, type WikiDocument } from '../../types/wiki'
import {
  WIKI_CODE_COPIED_MESSAGE,
  copyWikiCodeFromEvent,
  wikiCodeElementFromTarget,
} from '../../utils/wikiCodeCopy'
import {
  appendMarkdownAtEnd,
  downloadWikiMarkdown,
  getWikiEditorMarkdown,
  readMarkdownFile,
  wikiMarkdownAcceptTypes,
  wikiMarkdownFileName,
} from '../../utils/wikiMarkdown'
import { insertWikiMedia, openWikiLink } from '../../utils/wikiMedia'
import { createWikiEditorExtensions } from './wikiExtensions'
import WikiEditorToolbar from './WikiEditorToolbar.vue'
import WikiLinkPopover from './WikiLinkPopover.vue'

const props = withDefaults(
  defineProps<{
    document: WikiDocument
    editable?: boolean
  }>(),
  { editable: false },
)

const emit = defineEmits<{
  save: [payload: { id: string; title: string; content: JSONContent }]
  'markdown-error': [message: string]
}>()

const { t } = useI18n()
const themeVars = useThemeVars()
const message = useMessage()
const { isMobile } = useMobileLayout()
const { isOpen: keyboardOpen, inset: keyboardInset } = useVirtualKeyboard()
const editorStyle = computed(() => ({
  '--wiki-text': themeVars.value.textColor1,
  '--wiki-text-2': themeVars.value.textColor2,
  '--wiki-text-3': themeVars.value.textColor3,
  '--wiki-primary': themeVars.value.primaryColor,
  '--wiki-divider': themeVars.value.dividerColor,
  '--wiki-card': themeVars.value.cardColor,
  '--wiki-warning': themeVars.value.warningColor,
  color: themeVars.value.textColor1,
}))

const title = ref(props.document.title)
const titleInput = ref<HTMLTextAreaElement | null>(null)
const linkPopover = ref<{ open: () => void } | null>(null)
const editorTick = ref(0)
const editorFocused = ref(false)
const markdownInput = ref<HTMLInputElement | null>(null)
const showFloatingToolbar = computed(
  () => isMobile.value && (keyboardOpen.value || editorFocused.value),
)

let saveTimer: ReturnType<typeof setTimeout> | null = null
let skipNextUpdate = false

const editor = useEditor({
  content: props.document.content,
  editable: props.editable,
  extensions: createWikiEditorExtensions({
    placeholder: () => t('wiki.editorPlaceholder'),
  }),
  editorProps: {
    attributes: {
      class: 'wiki-editor__prose',
    },
    handleClick(_view, _pos, event) {
      if (props.editable) return false
      const target = event.target
      if (!(target instanceof Element)) return false
      const anchor = target.closest('a')
      if (!anchor?.href) return false
      event.preventDefault()
      openWikiLink(anchor.getAttribute('href') ?? anchor.href)
      return true
    },
    handlePaste(_view, event) {
      if (!props.editable) return true
      const files = Array.from(event.clipboardData?.files ?? [])
      if (!files.length) return false
      event.preventDefault()
      void uploadDroppedFiles(files)
      return true
    },
    handleDrop(_view, event) {
      if (!props.editable) return true
      const files = Array.from(event.dataTransfer?.files ?? [])
      if (!files.length) return false
      event.preventDefault()
      void uploadDroppedFiles(files)
      return true
    },
  },
  onTransaction() {
    editorTick.value += 1
  },
  onFocus() {
    editorFocused.value = true
  },
  onBlur() {
    window.setTimeout(() => {
      editorFocused.value = editor.value?.isFocused ?? false
    }, 50)
  },
  onUpdate() {
    if (skipNextUpdate) {
      skipNextUpdate = false
      return
    }
    scheduleSave()
  },
})

function copyReaderCode(event: Event): boolean {
  if (props.editable) return false
  const target = event.target
  if (target instanceof Element && target.closest('a')) return false
  if (!wikiCodeElementFromTarget(target)) return false
  event.preventDefault()
  void copyWikiCodeFromEvent(event).then((text) => {
    if (text) message.success(WIKI_CODE_COPIED_MESSAGE)
  })
  return true
}

async function uploadDroppedFiles(files: File[]) {
  const instance = editor.value
  if (!instance) return
  try {
    await insertWikiMedia(instance, files)
  } catch (error) {
    console.error(error)
  }
}

function scheduleSave() {
  if (!props.editable) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    flushSave()
  }, 700)
}

function flushSave() {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  const instance = editor.value
  if (!props.editable || !instance || instance.isDestroyed) return
  emit('save', {
    id: props.document.id,
    title: title.value.trim() || t('common.untitled'),
    content: instance.getJSON(),
  })
}

function resizeTitleField() {
  const el = titleInput.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

function onTitleInput() {
  resizeTitleField()
  scheduleSave()
}

function focusEditor() {
  editor.value?.commands.focus('start')
}

function onTitleArrowDown(event: KeyboardEvent) {
  const el = event.target
  if (!(el instanceof HTMLTextAreaElement)) return
  if (el.selectionStart !== el.value.length || el.selectionEnd !== el.value.length) return
  event.preventDefault()
  focusEditor()
}

function onTitleBlur() {
  const next = title.value.trim() || t('common.untitled')
  if (title.value !== next) title.value = next
  flushSave()
}

function openLinkPopover() {
  linkPopover.value?.open()
}

function openMarkdownImport() {
  if (!props.editable) return
  markdownInput.value?.click()
}

async function onMarkdownFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !props.editable) return

  const instance = editor.value
  if (!instance || instance.isDestroyed) return

  try {
    const markdown = await readMarkdownFile(file)
    appendMarkdownAtEnd(instance, markdown)
    scheduleSave()
  } catch (error) {
    emit(
      'markdown-error',
      fallbackError(error, 'wiki.importError'),
    )
  }
}

function exportMarkdown() {
  const instance = editor.value
  if (!instance || instance.isDestroyed) return
  try {
    const markdown = getWikiEditorMarkdown(instance)
    downloadWikiMarkdown(markdown, wikiMarkdownFileName(title.value))
  } catch (error) {
    const message =
      fallbackError(error, 'wiki.exportError')
    emit('markdown-error', message)
  }
}

function onKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    flushSave()
  }
}

watch(
  () => props.editable,
  async (value) => {
    editor.value?.setEditable(value)
    if (!value) return
    await nextTick()
    resizeTitleField()
  },
)

watch(
  () => [props.document.id, props.document.updated_at] as const,
  async ([id], previous) => {
    const prevId = previous?.[0]
    if (id !== prevId) {
      title.value = props.document.title
      skipNextUpdate = true
      editor.value?.commands.setContent(props.document.content, { emitUpdate: false })
      await nextTick()
      resizeTitleField()
      return
    }

    if (saveTimer) return

    const localContent = editor.value?.getJSON()
    const sameTitle = title.value === props.document.title
    const sameContent = JSON.stringify(localContent) === JSON.stringify(props.document.content)
    if (sameTitle && sameContent) return

    title.value = props.document.title
    skipNextUpdate = true
    editor.value?.commands.setContent(props.document.content, { emitUpdate: false })
    await nextTick()
    resizeTitleField()
  },
)

onMounted(() => {
  resizeTitleField()
})

onBeforeUnmount(() => {
  if (props.editable) flushSave()
})

defineExpose({ flushSave, openMarkdownImport, exportMarkdown })
</script>

<template>
  <div
    class="wiki.editor"
    :class="{ 'wiki.editor--reader': !editable }"
    :style="editorStyle"
    @keydown="onKeydown"
    @click="copyReaderCode"
  >
    <Teleport v-if="editor" defer :to="isMobile ? 'body' : `#${WIKI_EDITOR_TOOLBAR_HOST_ID}`">
      <WikiEditorToolbar
        :editor="editor"
        :floating="isMobile"
        :visible="editable && (!isMobile || showFloatingToolbar)"
        :keyboard-inset="keyboardInset"
        @open-link="openLinkPopover"
        @import-markdown="openMarkdownImport"
        @export-markdown="exportMarkdown"
      />
    </Teleport>

    <input
      ref="markdownInput"
      type="file"
      class="wiki-editor__markdown-input"
      tabindex="-1"
      :accept="wikiMarkdownAcceptTypes()"
      aria-hidden="true"
      @change="onMarkdownFileChange"
    />

    <WikiLinkPopover v-if="editor && editable" ref="linkPopover" :editor="editor" />

    <div
      class="wiki-editor__body"
      :class="{ 'wiki-editor__body--keyboard': editable && showFloatingToolbar }"
    >
      <textarea
        v-if="editable"
        ref="titleInput"
        v-model="title"
        class="wiki-editor__title"
        rows="1"
        maxlength="200"
        :placeholder="$t('common.untitled')"
        :aria-label="$t('wiki.documentTitleAria')"
        @input="onTitleInput"
        @keydown.enter.prevent="focusEditor"
        @keydown.down="onTitleArrowDown"
        @blur="onTitleBlur"
      />
      <h1 v-else class="wiki-editor__title wiki-editor__title--reader">
        {{ title || $t('common.untitled') }}
      </h1>
      <EditorContent :editor="editor" />
    </div>
  </div>
</template>

<style scoped>
.wiki.editor {
  display: flex;
  flex-direction: column;
  width: 100%;
}

.wiki-editor__markdown-input {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.wiki-editor__body {
  padding: 0px 60px 48px;
}

.wiki-editor__title {
  display: block;
  width: 100%;
  box-sizing: border-box;
  margin: 0 0 8px;
  padding: 8px 0 16px;
  border: 0;
  border-bottom: 1px solid var(--wiki-divider, var(--n-divider-color));
  outline: none;
  resize: none;
  overflow: hidden;
  field-sizing: content;
  background: transparent;
  color: var(--wiki-text, inherit);
  font-family: inherit;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
}

.wiki-editor__title--reader {
  overflow-wrap: anywhere;
}

.wiki.editor--reader :deep(.tiptap) {
  cursor: default;
}

.wiki.editor--reader :deep(.tiptap pre),
.wiki.editor--reader :deep(.tiptap code) {
  cursor: pointer;
}

.wiki.editor--reader :deep(.tiptap .column-resize-handle),
.wiki-editor__body :deep(.tiptap[contenteditable='false'] .column-resize-handle) {
  display: none;
}

.wiki.editor--reader :deep(.tiptap.resize-cursor),
.wiki-editor__body :deep(.tiptap[contenteditable='false'].resize-cursor) {
  cursor: default;
}

.wiki.editor--reader :deep(.tiptap p.is-editor-empty:first-child::before) {
  content: none;
}

.wiki-editor__title::placeholder {
  color: var(--wiki-text-3, var(--n-text-color-3));
  font-weight: 700;
  opacity: 1;
}

.wiki-editor__body--keyboard {
  padding-bottom: 72px;
}

.wiki-editor__body :deep(.tiptap),
.wiki-editor__body :deep(.wiki-editor__prose) {
  outline: none;
  min-height: 50vh;
  color: var(--wiki-text, inherit);
  font-size: 16px;
  line-height: 1.7;
}

.wiki-editor__body :deep(.tiptap p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  color: var(--wiki-text-3, var(--n-text-color-3));
  pointer-events: none;
}

.wiki-editor__body :deep(.tiptap h1),
.wiki-editor__body :deep(.tiptap h2),
.wiki-editor__body :deep(.tiptap h3) {
  line-height: 1.3;
  font-weight: 700;
  margin: 1.2em 0 0.5em;
}

.wiki-editor__body :deep(.tiptap h1) { font-size: 1.75rem; }
.wiki-editor__body :deep(.tiptap h2) { font-size: 1.4rem; }
.wiki-editor__body :deep(.tiptap h3) { font-size: 1.15rem; }

.wiki-editor__body :deep(.tiptap p) {
  margin: 0.6em 0;
}

.wiki-editor__body :deep(.tiptap ul),
.wiki-editor__body :deep(.tiptap ol) {
  padding-left: 1.4em;
  margin: 0.6em 0;
}

.wiki-editor__body :deep(.tiptap ul[data-type='taskList']) {
  list-style: none;
  padding-left: 0;
}

.wiki-editor__body :deep(.tiptap ul[data-type='taskList'] li) {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.wiki-editor__body :deep(.tiptap ul[data-type='taskList'] li > label) {
  margin-top: 0.35em;
}

.wiki-editor__body :deep(.tiptap ul[data-type='taskList'] li > div) {
  flex: 1;
}

.wiki-editor__body :deep(.tiptap blockquote) {
  margin: 0.8em 0;
  padding: 0.2em 0 0.2em 1em;
  border-left: 3px solid var(--wiki-primary, var(--n-primary-color));
  color: var(--wiki-text-2, var(--n-text-color-2));
}

.wiki-editor__body :deep(.tiptap pre) {
  margin: 0.8em 0;
  padding: 12px 14px;
  overflow: auto;
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--wiki-text, currentColor) 8%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9em;
}

.wiki-editor__body :deep(.tiptap code) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9em;
  padding: 0.1em 0.35em;
  border-radius: 4px;
  background: color-mix(in srgb, var(--wiki-text, currentColor) 8%, transparent);
}

.wiki-editor__body :deep(.tiptap pre code) {
  padding: 0;
  background: transparent;
}

.wiki-editor__body :deep(.tiptap a) {
  color: var(--wiki-primary, var(--n-primary-color));
  text-decoration: underline;
  cursor: pointer;
}

.wiki-editor__body :deep(.tiptap img) {
  max-width: 100%;
  height: auto;
  border-radius: var(--radius);
}

.wiki-editor__body :deep([data-resize-container][data-node='image']) {
  max-width: 100%;
  width: max-content;
  margin: 0.6em 0;
  align-items: flex-start;
}

.wiki-editor__body :deep([data-resize-wrapper]) {
  max-width: 100%;
  width: max-content;
  line-height: 0;
  font-size: 0;
}

.wiki-editor__body :deep([data-resize-wrapper] img) {
  display: block;
  max-width: 100%;
  height: auto;
  border-radius: var(--radius);
}

.wiki-editor__body :deep([data-resize-handle]) {
  z-index: 20;
  box-sizing: border-box;
  background: var(--wiki-primary, var(--n-primary-color));
}

.wiki-editor__body :deep([data-resize-handle='right']) {
  top: 0;
  right: 0;
  bottom: 0;
  width: 3px;
  opacity: 0;
  cursor: ew-resize;
  cursor: col-resize;
}

.wiki-editor__body :deep([data-resize-handle='bottom']) {
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  opacity: 0;
  cursor: ns-resize;
  cursor: row-resize;
}

.wiki-editor__body :deep([data-resize-handle='bottom-right']) {
  right: 0;
  bottom: 0;
  width: 10px;
  height: 10px;
  opacity: 0;
  cursor: nwse-resize;
}

.wiki-editor--reader :deep([data-resize-handle]) {
  display: none;
}

.wiki-editor__body :deep(.tiptap hr) {
  margin: 1.4em 0;
  border: 0;
  border-top: 1px solid var(--wiki-divider, var(--n-divider-color));
}

.wiki-editor__body :deep(.tiptap mark) {
  background: color-mix(in srgb, var(--wiki-warning, var(--n-warning-color, #f0a020)) 45%, transparent);
  border-radius: 2px;
  padding: 0.05em 0.15em;
}

.wiki-editor__body :deep(.tiptap .tableWrapper) {
  width: 100%;
  margin: 1em 0;
  overflow-x: auto;
}

.wiki-editor__body :deep(.tiptap table) {
  border-collapse: collapse;
  table-layout: fixed;
  width: 100%;
  min-width: 100%;
  max-width: 100%;
  margin: 0;
  overflow: hidden;
}

.wiki-editor__body :deep(.tiptap th),
.wiki-editor__body :deep(.tiptap td) {
  position: relative;
  box-sizing: border-box;
  border: 1px solid var(--wiki-divider, var(--n-divider-color));
  padding: 8px 10px;
  min-width: 80px;
  vertical-align: top;
}

.wiki-editor__body :deep(.tiptap th > *),
.wiki-editor__body :deep(.tiptap td > *) {
  margin-top: 0;
  margin-bottom: 0;
}

.wiki-editor__body :deep(.tiptap th) {
  background: color-mix(in srgb, var(--wiki-text, currentColor) 6%, transparent);
  font-weight: 600;
}

.wiki-editor__body :deep(.tiptap .selectedCell) {
  background: color-mix(in srgb, var(--wiki-primary, var(--n-primary-color)) 12%, transparent);
}

.wiki-editor__body :deep(.tiptap .column-resize-handle) {
  position: absolute;
  right: -2px;
  top: 0;
  bottom: -2px;
  width: 4px;
  z-index: 20;
  pointer-events: none;
  background: var(--wiki-primary, var(--n-primary-color));
}

.wiki-editor__body :deep(.tiptap.resize-cursor) {
  cursor: ew-resize;
  cursor: col-resize;
}

.wiki-editor__body :deep([data-type='details']) {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  margin: 0.8em 0;
  padding: 8px 10px;
  border: 1px solid var(--wiki-divider, var(--n-divider-color));
  border-radius: var(--radius, 8px);
  background: color-mix(in srgb, var(--wiki-text, currentColor) 4%, transparent);
}

.wiki-editor__body :deep([data-type='details'] > button) {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-top: 2px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--wiki-text-2, inherit);
  cursor: pointer;
}

.wiki-editor__body :deep([data-type='details'] > button::before) {
  content: '';
  width: 0;
  height: 0;
  border-top: 5px solid transparent;
  border-bottom: 5px solid transparent;
  border-left: 7px solid currentColor;
}

.wiki-editor__body :deep([data-type='details'].is-open > button::before) {
  transform: rotate(90deg);
}

.wiki-editor__body :deep([data-type='details'] > button:hover) {
  background: color-mix(in srgb, var(--wiki-text, currentColor) 8%, transparent);
}

.wiki-editor__body :deep([data-type='details'] > div) {
  flex: 1;
  min-width: 0;
}

.wiki-editor__body :deep([data-type='details'] summary) {
  cursor: text;
  font-weight: 600;
  list-style: none;
}

.wiki-editor__body :deep([data-type='details'] summary::-webkit-details-marker) {
  display: none;
}

.wiki-editor__body :deep([data-type='detailsContent']) {
  margin-top: 0.4em;
}

.wiki-editor__body :deep([data-type='detailsContent'] > :first-child) {
  margin-top: 0;
}

@media (max-width: 768px) {
  .wiki-editor__body {
    padding: 12px 20px 48px;
  }

  .wiki-editor__title {
    font-size: 1.65rem;
    padding: 4px 0 12px;
  }
}
</style>
