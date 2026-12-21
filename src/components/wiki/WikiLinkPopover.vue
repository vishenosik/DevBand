<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { NIcon, useThemeVars } from 'naive-ui'
import { OpenOutline, ReturnDownBackOutline, TrashOutline } from '@vicons/ionicons5'
import { LINK_ATTRS, openWikiLink } from '../../utils/wikiMedia'

defineOptions({ name: 'WikiLinkPopover' })

const props = withDefaults(
  defineProps<{
    editor: Editor
    autoOpenOnLinkActive?: boolean
  }>(),
  {
    autoOpenOnLinkActive: true,
  },
)

const themeVars = useThemeVars()
const open = ref(false)
const url = ref('')
const input = ref<HTMLInputElement | null>(null)
const popoverEl = ref<HTMLElement | null>(null)
const left = ref(0)
const top = ref(0)
const requested = ref(false)
let savedFrom = 0
let savedTo = 0

const popoverStyle = computed(() => ({
  '--wiki-text': themeVars.value.textColor1,
  '--wiki-text-2': themeVars.value.textColor2,
  '--wiki-primary': themeVars.value.primaryColor,
  '--wiki-divider': themeVars.value.dividerColor,
  '--wiki-card': themeVars.value.cardColor,
  left: `${left.value}px`,
  top: `${top.value}px`,
}))

const canApply = computed(() => url.value.trim().length > 0)
const canOpen = computed(() => url.value.trim().length > 0)
const isActive = computed(() => props.editor.isActive('link'))
let lastActive = false

function currentHref() {
  const href = props.editor.getAttributes('link').href
  return typeof href === 'string' ? href : ''
}

function snapshotSelection() {
  const { from, to } = props.editor.state.selection
  savedFrom = from
  savedTo = to
}

function updatePosition() {
  try {
    const { view, state } = props.editor
    const { from, to } = state.selection
    const start = view.coordsAtPos(from)
    const end = view.coordsAtPos(Math.max(from, to))
    const editorRect = view.dom.getBoundingClientRect()
    const popoverWidth = popoverEl.value?.offsetWidth ?? 360
    const popoverHeight = popoverEl.value?.offsetHeight ?? 40
    const gap = 8
    const linkTop = Math.min(start.top, end.top)
    const linkBottom = Math.max(start.bottom, end.bottom)
    const rawLeft = Math.min(start.left, end.left)
    left.value = Math.round(
      Math.min(
        Math.max(rawLeft, editorRect.left, 8),
        Math.max(8, window.innerWidth - popoverWidth - 8),
      ),
    )
    const above = linkTop - gap - popoverHeight
    top.value = Math.round(above >= 8 ? above : linkBottom + gap)
  } catch {
    // Selection can be stale while the editor unmounts.
  }
}

function syncFromEditor() {
  url.value = currentHref()
  snapshotSelection()
  if (open.value) updatePosition()
}

function showPopover() {
  snapshotSelection()
  url.value = currentHref()
  updatePosition()
  open.value = true
  void nextTick(() => {
    updatePosition()
    input.value?.focus()
  })
}

function hidePopover() {
  open.value = false
  requested.value = false
  lastActive = props.editor.isActive('link')
}

function openFromToolbar() {
  requested.value = true
  showPopover()
}

function restoreSelection() {
  props.editor.chain().setTextSelection({ from: savedFrom, to: savedTo }).focus().run()
}

function setLink() {
  const href = url.value.trim()
  if (!href) {
    removeLink()
    return
  }

  restoreSelection()
  const empty = props.editor.state.selection.empty
  const onLink = props.editor.isActive('link')
  let chain = props.editor
    .chain()
    .focus()
    .extendMarkRange('link')
    .setLink({ href, ...LINK_ATTRS })

  if (empty && !onLink) {
    chain = chain.insertContent({
      type: 'text',
      text: href,
      marks: [{ type: 'link', attrs: { href, ...LINK_ATTRS } }],
    })
  }

  chain.run()
  hidePopover()
}

function removeLink() {
  restoreSelection()
  props.editor
    .chain()
    .focus()
    .extendMarkRange('link')
    .unsetLink()
    .setMeta('preventAutolink', true)
    .run()
  url.value = ''
  hidePopover()
}

function openLink() {
  openWikiLink(url.value)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    setLink()
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    hidePopover()
    props.editor.commands.focus()
  }
}

function onPopoverMouseDown(event: MouseEvent) {
  const target = event.target
  if (target instanceof HTMLInputElement) return
  event.preventDefault()
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!open.value) return
  const target = event.target
  if (!(target instanceof Element)) return
  if (target.closest('.wiki-link-popover, .app-toolbar-menu')) return
  if (target.closest('.wiki-editor__prose a, .ProseMirror a')) return
  hidePopover()
}

watch(
  () => props.editor,
  (instance, _prev, onCleanup) => {
    const onSelection = () => {
      syncFromEditor()
      const active = instance.isActive('link')
      if (active && !lastActive && props.autoOpenOnLinkActive) {
        showPopover()
      } else if (active && open.value) {
        updatePosition()
      } else if (!active && !requested.value) {
        hidePopover()
      }
      lastActive = active
    }
    instance.on('selectionUpdate', onSelection)
    instance.on('transaction', onSelection)
    onSelection()
    onCleanup(() => {
      instance.off('selectionUpdate', onSelection)
      instance.off('transaction', onSelection)
    })
  },
  { immediate: true },
)

onMounted(() => {
  window.addEventListener('scroll', updatePosition, true)
  window.addEventListener('resize', updatePosition)
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updatePosition, true)
  window.removeEventListener('resize', updatePosition)
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
})

defineExpose({ open: openFromToolbar })
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      ref="popoverEl"
      class="wiki-link-popover"
      :style="popoverStyle"
      role="dialog"
      :aria-label="$t('wiki.link')"
      @mousedown="onPopoverMouseDown"
    >
      <input
        ref="input"
        v-model="url"
        class="wiki-link-popover__input"
        type="url"
        placeholder="https://"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        aria-label="URL"
        @keydown="onKeydown"
      >
      <n-button
        quaternary
        circle
        size="small"
        class="wiki-link-popover__btn"
        :disabled="!canApply"
        :aria-label="$t('common.apply')"
        :title="$t('common.apply')"
        @click="setLink"
      >
        <template #icon>
          <n-icon :size="16"><ReturnDownBackOutline /></n-icon>
        </template>
      </n-button>
      <span class="wiki-link-popover__sep" />
      <n-button
        quaternary
        circle
        size="small"
        class="wiki-link-popover__btn"
        :disabled="!canOpen"
        :aria-label="$t('common.open')"
        :title="$t('common.open')"
        @click="openLink"
      >
        <template #icon>
          <n-icon :size="16"><OpenOutline /></n-icon>
        </template>
      </n-button>
      <n-button
        quaternary
        circle
        size="small"
        class="wiki-link-popover__btn"
        :disabled="!isActive"
        :aria-label="$t('common.remove')"
        :title="$t('common.remove')"
        @click="removeLink"
      >
        <template #icon>
          <n-icon :size="16"><TrashOutline /></n-icon>
        </template>
      </n-button>
    </div>
  </Teleport>
</template>

<style scoped>
.wiki-link-popover {
  position: fixed;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px 4px 4px 10px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--wiki-card, var(--n-card-color)) 94%, transparent);
  border: 1px solid color-mix(in srgb, var(--wiki-divider, var(--n-divider-color)) 80%, transparent);
  box-shadow: 0 8px 24px rgb(16 24 40 / 0.12);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: var(--wiki-text, inherit);
}

.wiki-link-popover__input {
  width: min(280px, calc(100vw - 160px));
  min-width: 140px;
  height: 28px;
  margin: 0;
  padding: 0 8px 0 2px;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 13px;
}

.wiki-link-popover__input::placeholder {
  color: var(--wiki-text-2, inherit);
  opacity: 0.6;
}

.wiki-link-popover__sep {
  width: 1px;
  height: 18px;
  margin: 0 4px;
  background: color-mix(in srgb, var(--wiki-divider, currentColor) 80%, transparent);
}

.wiki-link-popover__btn {
  --n-height: 28px;
  --n-width: 28px;
  --n-padding: 0;
  --n-icon-margin: 0;
  width: 28px;
  min-width: 28px;
  height: 28px;
}
</style>
