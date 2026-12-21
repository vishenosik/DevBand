<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Component } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { NIcon, useThemeVars } from 'naive-ui'
import type { DropdownOption } from 'naive-ui'
import {
  AddOutline,
  ArrowRedoOutline,
  ArrowUndoOutline,
  AttachOutline,
  CheckboxOutline,
  ChevronDownOutline,
  CodeSlashOutline,
  ColorFillOutline,
  CloudUploadOutline,
  DocumentAttachOutline,
  DownloadOutline,
  GridOutline,
  ImageOutline,
  LinkOutline,
  ListCircleOutline,
  ListOutline,
  RemoveOutline,
  TextOutline,
  TrashOutline,
} from '@vicons/ionicons5'
import {
  APP_TOOLBAR_INTERACTIVE_SELECTOR,
  APP_TOOLBAR_MENU_CLASS,
  AppToolbarButton,
  AppToolbarGroup,
  AppToolbarReveal,
} from '@app-toolbar'
import { insertWikiMediaDropZone } from '../../utils/wikiMedia'

const IS_MAC = typeof navigator !== 'undefined'
  && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)

const SHORTCUTS = {
  undo: 'Mod-z',
  redo: 'Mod-Shift-z',
  h1: 'Mod-Alt-1',
  h2: 'Mod-Alt-2',
  h3: 'Mod-Alt-3',
  codeBlock: 'Mod-Alt-c',
  bold: 'Mod-b',
  italic: 'Mod-i',
  strike: 'Mod-Shift-s',
  underline: 'Mod-u',
  highlight: 'Mod-Shift-h',
  orderedList: 'Mod-Shift-7',
  bulletList: 'Mod-Shift-8',
  taskList: 'Mod-Shift-9',
} as const

defineOptions({ name: 'WikiEditorToolbar' })

const props = withDefaults(
  defineProps<{
    editor?: Editor | null
    floating?: boolean
    visible?: boolean
    keyboardInset?: number
  }>(),
  {
    editor: null,
    floating: false,
    visible: true,
    keyboardInset: 0,
  },
)

const emit = defineEmits<{
  openLink: []
  importMarkdown: []
  exportMarkdown: []
}>()

const themeVars = useThemeVars()
const tick = ref(0)

function formatShortcut(binding: string) {
  const tokens = binding.split('-').map((token) => {
    switch (token) {
      case 'Mod':
        return IS_MAC ? '⌘' : 'Ctrl'
      case 'Shift':
        return IS_MAC ? '⇧' : 'Shift'
      case 'Alt':
        return IS_MAC ? '⌥' : 'Alt'
      default:
        return token.length === 1 ? token.toUpperCase() : token
    }
  })
  return IS_MAC ? tokens.join('') : tokens.join('+')
}

function withShortcut(label: string, binding?: string) {
  return binding ? `${label} (${formatShortcut(binding)})` : label
}

const toolbarStyle = computed(() => ({
  '--app-toolbar-surface': themeVars.value.cardColor,
  '--app-toolbar-border': themeVars.value.dividerColor,
  color: themeVars.value.textColor1,
  bottom: props.floating ? `${props.keyboardInset}px` : undefined,
}))

watch(
  () => props.editor,
  (instance, _prev, onCleanup) => {
    if (!instance) return
    const bump = () => {
      tick.value += 1
    }
    instance.on('transaction', bump)
    instance.on('selectionUpdate', bump)
    onCleanup(() => {
      instance.off('transaction', bump)
      instance.off('selectionUpdate', bump)
    })
  },
  { immediate: true },
)

function retainEditorFocus(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element)) return
  if (target.closest(APP_TOOLBAR_INTERACTIVE_SELECTOR)) {
    event.preventDefault()
  }
}

onMounted(() => {
  document.addEventListener('mousedown', retainEditorFocus, { capture: true })
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', retainEditorFocus, { capture: true })
})

function chain() {
  return props.editor?.chain().focus()
}

function isActive(name: string, attrs?: Record<string, unknown>) {
  tick.value
  if (!props.editor) return false
  return attrs ? props.editor.isActive(name, attrs) : props.editor.isActive(name)
}

function canUndo() {
  tick.value
  return props.editor?.can().undo() ?? false
}

function canRedo() {
  tick.value
  return props.editor?.can().redo() ?? false
}

function inTable() {
  return isActive('table')
}

function inSpoiler() {
  return isActive('details')
}

function canTable(
  command:
    | 'addRowBefore'
    | 'addRowAfter'
    | 'deleteRow'
    | 'addColumnBefore'
    | 'addColumnAfter'
    | 'deleteColumn'
    | 'deleteTable',
) {
  tick.value
  return props.editor?.can()[command]() ?? false
}

function activeColor(active: boolean) {
  return active ? themeVars.value.primaryColor : undefined
}

function renderLabel(label: string, active: boolean, shortcut?: string) {
  return h(
    'span',
    {
      class: 'app-toolbar__option-label',
      style: {
        color: activeColor(active),
        fontWeight: active ? 600 : 400,
      },
    },
    [
      h('span', label),
      shortcut
        ? h('span', { class: 'app-toolbar__shortcut' }, formatShortcut(shortcut))
        : null,
    ],
  )
}

function renderIcon(icon: Component, active = false) {
  return () =>
    h(
      NIcon,
      { size: 18, color: activeColor(active) },
      { default: () => h(icon) },
    )
}

function renderGlyph(letter: string, active: boolean, fontStyle: Record<string, string>) {
  return () =>
    h(
      'span',
      {
        class: 'app-toolbar__glyph',
        style: {
          ...fontStyle,
          color: activeColor(active),
        },
      },
      letter,
    )
}

function item(
  key: string,
  label: string,
  icon: Component | (() => ReturnType<typeof h>),
  active: boolean,
  shortcut?: string,
  extra?: Partial<DropdownOption>,
): DropdownOption {
  return {
    key,
    label: () => renderLabel(label, active, shortcut),
    icon: typeof icon === 'function'
      ? (icon as () => ReturnType<typeof h>)
      : renderIcon(icon, active),
    ...extra,
  }
}

const formattingOptions = computed<DropdownOption[]>(() => [
  item(
    'h1',
    'Заголовок 1',
    renderGlyph('H1', isActive('heading', { level: 1 }), { fontWeight: '800', fontSize: '11px' }),
    isActive('heading', { level: 1 }),
    SHORTCUTS.h1,
  ),
  item(
    'h2',
    'Заголовок 2',
    renderGlyph('H2', isActive('heading', { level: 2 }), { fontWeight: '700', fontSize: '11px' }),
    isActive('heading', { level: 2 }),
    SHORTCUTS.h2,
  ),
  item(
    'h3',
    'Заголовок 3',
    renderGlyph('H3', isActive('heading', { level: 3 }), { fontWeight: '600', fontSize: '11px' }),
    isActive('heading', { level: 3 }),
    SHORTCUTS.h3,
  ),
  { type: 'divider', key: 'fmt-div' },
  item('paragraph', 'Текст', TextOutline, isActive('paragraph') && !isActive('heading')),
  item('codeBlock', 'Код', CodeSlashOutline, isActive('codeBlock'), SHORTCUTS.codeBlock),
  item('hr', 'Разделитель', RemoveOutline, false),
  item(
    'spoiler',
    inSpoiler() ? 'Убрать спойлер' : 'Спойлер',
    ChevronDownOutline,
    inSpoiler(),
  ),
])

const marksOptions = computed<DropdownOption[]>(() => [
  item(
    'bold',
    'Жирный',
    renderGlyph('B', isActive('bold'), { fontWeight: '800' }),
    isActive('bold'),
    SHORTCUTS.bold,
  ),
  item(
    'italic',
    'Курсив',
    renderGlyph('I', isActive('italic'), { fontStyle: 'italic' }),
    isActive('italic'),
    SHORTCUTS.italic,
  ),
  item(
    'strike',
    'Зачёркнутый',
    renderGlyph('S', isActive('strike'), { textDecoration: 'line-through' }),
    isActive('strike'),
    SHORTCUTS.strike,
  ),
  item(
    'underline',
    'Подчёркнутый',
    renderGlyph('U', isActive('underline'), { textDecoration: 'underline' }),
    isActive('underline'),
    SHORTCUTS.underline,
  ),
  item('link', 'Ссылка', LinkOutline, isActive('link')),
  item('highlight', 'Выделение', ColorFillOutline, isActive('highlight'), SHORTCUTS.highlight),
])

const listOptions = computed<DropdownOption[]>(() => [
  item(
    'orderedList',
    'Нумерованный список',
    ListCircleOutline,
    isActive('orderedList'),
    SHORTCUTS.orderedList,
  ),
  item(
    'bulletList',
    'Маркированный список',
    ListOutline,
    isActive('bulletList'),
    SHORTCUTS.bulletList,
  ),
  item(
    'taskList',
    'Чек-лист',
    CheckboxOutline,
    isActive('taskList'),
    SHORTCUTS.taskList,
  ),
])

const tableOptions = computed<DropdownOption[]>(() => {
  if (!inTable()) {
    return [item('table', 'Вставить таблицу', GridOutline, false)]
  }

  return [
    item('addRowBefore', 'Строка выше', AddOutline, false, undefined, {
      disabled: !canTable('addRowBefore'),
    }),
    item('addRowAfter', 'Строка ниже', AddOutline, false, undefined, {
      disabled: !canTable('addRowAfter'),
    }),
    item('deleteRow', 'Удалить строку', RemoveOutline, false, undefined, {
      disabled: !canTable('deleteRow'),
    }),
    { type: 'divider', key: 'table-row-div' },
    item('addColumnBefore', 'Столбец слева', AddOutline, false, undefined, {
      disabled: !canTable('addColumnBefore'),
    }),
    item('addColumnAfter', 'Столбец справа', AddOutline, false, undefined, {
      disabled: !canTable('addColumnAfter'),
    }),
    item('deleteColumn', 'Удалить столбец', RemoveOutline, false, undefined, {
      disabled: !canTable('deleteColumn'),
    }),
    { type: 'divider', key: 'table-del-div' },
    item('table', 'Удалить таблицу', TrashOutline, true, undefined, {
      disabled: !canTable('deleteTable'),
    }),
  ]
})

const mediaOptions = computed<DropdownOption[]>(() => [
  item('photo', 'Фото', ImageOutline, isActive('image')),
  item('file', 'Файл', DocumentAttachOutline, false),
])

const groups = computed(() => [
  {
    key: 'marks',
    label: 'Форматирование',
    icon: null,
    active:
      isActive('heading', { level: 1 })
      || isActive('heading', { level: 2 })
      || isActive('heading', { level: 3 })
      || isActive('codeBlock')
      || inSpoiler(),
    options: formattingOptions.value,
  },
  {
    key: 'text_styles',
    label: 'Стиль текста',
    icon: null,
    active:
      isActive('bold')
      || isActive('italic')
      || isActive('strike')
      || isActive('underline')
      || isActive('link')
      || isActive('highlight'),
    options: marksOptions.value,
  },
  {
    key: 'lists',
    label: 'Списки',
    icon: ListOutline,
    active: isActive('orderedList') || isActive('bulletList') || isActive('taskList'),
    options: listOptions.value,
  },
  {
    key: 'table',
    label: 'Таблица',
    icon: GridOutline,
    active: inTable(),
    options: tableOptions.value,
  },
  {
    key: 'media',
    label: 'Медиа',
    icon: AttachOutline,
    active: isActive('image'),
    options: mediaOptions.value,
  },
])

function onSelect(key: string | number) {
  switch (String(key)) {
    case 'h1':
      chain()?.toggleHeading({ level: 1 }).run()
      break
    case 'h2':
      chain()?.toggleHeading({ level: 2 }).run()
      break
    case 'h3':
      chain()?.toggleHeading({ level: 3 }).run()
      break
    case 'paragraph':
      chain()?.setParagraph().run()
      break
    case 'codeBlock':
      chain()?.toggleCodeBlock().run()
      break
    case 'hr':
      chain()?.setHorizontalRule().run()
      break
    case 'spoiler':
      if (inSpoiler()) chain()?.unsetDetails().run()
      else chain()?.setDetails().run()
      break
    case 'bold':
      chain()?.toggleBold().run()
      break
    case 'italic':
      chain()?.toggleItalic().run()
      break
    case 'strike':
      chain()?.toggleStrike().run()
      break
    case 'underline':
      chain()?.toggleUnderline().run()
      break
    case 'link':
      emit('openLink')
      break
    case 'highlight':
      chain()?.toggleHighlight().run()
      break
    case 'orderedList':
      chain()?.toggleOrderedList().run()
      break
    case 'bulletList':
      chain()?.toggleBulletList().run()
      break
    case 'taskList':
      chain()?.toggleTaskList().run()
      break
    case 'table':
      if (inTable()) chain()?.deleteTable().run()
      else chain()?.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
      break
    case 'addRowBefore':
      chain()?.addRowBefore().run()
      break
    case 'addRowAfter':
      chain()?.addRowAfter().run()
      break
    case 'deleteRow':
      chain()?.deleteRow().run()
      break
    case 'addColumnBefore':
      chain()?.addColumnBefore().run()
      break
    case 'addColumnAfter':
      chain()?.addColumnAfter().run()
      break
    case 'deleteColumn':
      chain()?.deleteColumn().run()
      break
    case 'photo':
      if (props.editor) insertWikiMediaDropZone(props.editor, 'image')
      break
    case 'file':
      if (props.editor) insertWikiMediaDropZone(props.editor, 'file')
      break
    default:
      break
  }
}
</script>

<template>
  <AppToolbarReveal
    :visible="visible"
    :mode="floating ? 'float' : 'expand'"
    :style="toolbarStyle"
  >
    <AppToolbarGroup aria-label="Отмена и повтор">
      <AppToolbarButton
        :disabled="!canUndo()"
        :aria-label="withShortcut('Отменить', SHORTCUTS.undo)"
        :title="withShortcut('Отменить', SHORTCUTS.undo)"
        @click="chain()?.undo().run()"
      >
        <template #icon>
          <n-icon :size="20"><ArrowUndoOutline /></n-icon>
        </template>
      </AppToolbarButton>
      <AppToolbarButton
        :disabled="!canRedo()"
        :aria-label="withShortcut('Повторить', SHORTCUTS.redo)"
        :title="withShortcut('Повторить', SHORTCUTS.redo)"
        @click="chain()?.redo().run()"
      >
        <template #icon>
          <n-icon :size="20"><ArrowRedoOutline /></n-icon>
        </template>
      </AppToolbarButton>
    </AppToolbarGroup>

    <AppToolbarGroup role="toolbar" aria-label="Форматирование">
      <n-dropdown
        v-for="group in groups"
        :key="group.key"
        trigger="click"
        :keyboard="false"
        :options="group.options"
        :placement="floating ? 'top' : 'bottom'"
        size="medium"
        :z-index="4000"
        :content-class="APP_TOOLBAR_MENU_CLASS"
        @select="onSelect"
      >
        <AppToolbarButton
          :type="group.active ? 'primary' : 'default'"
          :aria-label="group.label"
          :title="group.label"
        >
          <template #icon>
            <span v-if="group.key === 'marks'" class="wiki-editor-toolbar__aa">Aa</span>
            <span v-if="group.key === 'text_styles'" class="wiki-editor-toolbar__aa">B</span>
            <n-icon v-else :size="20">
              <component :is="group.icon" />
            </n-icon>
          </template>
        </AppToolbarButton>
      </n-dropdown>
      <AppToolbarButton
        aria-label="Импорт Markdown"
        title="Импорт Markdown"
        @click="emit('importMarkdown')"
      >
        <template #icon>
          <n-icon :size="20"><CloudUploadOutline /></n-icon>
        </template>
      </AppToolbarButton>
      <AppToolbarButton
        aria-label="Экспорт Markdown"
        title="Экспорт Markdown"
        @click="emit('exportMarkdown')"
      >
        <template #icon>
          <n-icon :size="20"><DownloadOutline /></n-icon>
        </template>
      </AppToolbarButton>
    </AppToolbarGroup>
  </AppToolbarReveal>
</template>

<style scoped>
.wiki-editor-toolbar__aa {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1;
}
</style>
