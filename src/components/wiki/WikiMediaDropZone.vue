<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { fallbackError } from '../../i18n'
import { CloudUploadOutline, CloseOutline } from '@vicons/ionicons5'
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/vue-3'
import type { MediaDropKind } from './mediaDropZone'
import { insertWikiMediaAt } from '../../utils/wikiMedia'

const { t } = useI18n()
const props = defineProps<NodeViewProps>()

const fileInput = ref<HTMLInputElement | null>(null)
const over = ref(false)
const uploading = ref(false)
const error = ref<string | null>(null)

const kind = computed<MediaDropKind>(() =>
  props.node.attrs.kind === 'image' ? 'image' : 'file',
)

const accept = computed(() => (kind.value === 'image' ? 'image/*' : undefined))

const title = computed(() =>
  kind.value === 'image' ? t('wiki.dropImage') : t('wiki.dropFile'),
)

const hint = computed(() =>
  kind.value === 'image' ? t('wiki.chooseImage') : t('wiki.chooseFile'),
)

function isAccepted(file: File) {
  return kind.value !== 'image' || file.type.startsWith('image/')
}

async function applyFiles(files: File[]) {
  const accepted = files.filter(isAccepted)
  if (!accepted.length) {
    error.value = kind.value === 'image' ? t('wiki.imageOnly') : t('wiki.chooseAFile')
    return
  }

  const from = props.getPos()
  if (typeof from !== 'number') return

  uploading.value = true
  error.value = null
  try {
    await insertWikiMediaAt(props.editor, accepted, {
      from,
      to: from + props.node.nodeSize,
    })
  } catch (err) {
    error.value = fallbackError(err, 'wiki.uploadError')
  } finally {
    uploading.value = false
  }
}

function onDragOver(event: DragEvent) {
  event.preventDefault()
  over.value = true
}

function onDragLeave() {
  over.value = false
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  event.stopPropagation()
  over.value = false
  void applyFiles(Array.from(event.dataTransfer?.files ?? []))
}

function onPick() {
  if (uploading.value) return
  fileInput.value?.click()
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  void applyFiles(Array.from(input.files ?? []))
  input.value = ''
}

function removeZone(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  const from = props.getPos()
  if (typeof from !== 'number') return
  props.editor
    .chain()
    .focus()
    .deleteRange({ from, to: from + props.node.nodeSize })
    .run()
}
</script>

<template>
  <NodeViewWrapper
    as="div"
    class="wiki-media-dropzone"
    :class="{
      'wiki-media-dropzone--over': over,
      'wiki-media-dropzone--busy': uploading,
    }"
    contenteditable="false"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
    @click.stop="onPick"
  >
    <button
      type="button"
      class="wiki-media-dropzone__close"
      :aria-label="$t('common.remove')"
      :title="$t('common.remove')"
      @click="removeZone"
    >
      <n-icon :size="16"><CloseOutline /></n-icon>
    </button>
    <n-icon :size="28" class="wiki-media-dropzone__icon">
      <CloudUploadOutline />
    </n-icon>
    <p class="wiki-media-dropzone__title">
      {{ uploading ? $t('wiki.uploading') : title }}
    </p>
    <p v-if="!uploading" class="wiki-media-dropzone__hint">{{ hint }}</p>
    <p v-if="error" class="wiki-media-dropzone__error">{{ error }}</p>
    <input
      ref="fileInput"
      type="file"
      class="wiki-media-dropzone__input"
      :accept="accept"
      :disabled="uploading"
      @change="onFileChange"
      @click.stop
    >
  </NodeViewWrapper>
</template>

<style scoped>
.wiki-media-dropzone {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 1em 0;
  padding: 28px 16px;
  border: 1.5px dashed color-mix(in srgb, var(--wiki-divider, currentColor) 90%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--wiki-text, currentColor) 4%, transparent);
  color: var(--wiki-text-2, inherit);
  cursor: pointer;
  user-select: none;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.wiki-media-dropzone--over {
  border-color: var(--wiki-primary, #18a058);
  background: color-mix(in srgb, var(--wiki-primary, #18a058) 10%, transparent);
}

.wiki-media-dropzone--busy {
  pointer-events: none;
  opacity: 0.72;
}

.wiki-media-dropzone__icon {
  color: var(--wiki-text-3, inherit);
}

.wiki-media-dropzone__title {
  margin: 8px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--wiki-text, inherit);
}

.wiki-media-dropzone__hint {
  margin: 0;
  font-size: 13px;
  color: var(--wiki-text-3, inherit);
}

.wiki-media-dropzone__error {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--n-error-color, #d03050);
}

.wiki-media-dropzone__close {
  position: absolute;
  top: 8px;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--wiki-text-3, inherit);
  cursor: pointer;
}

.wiki-media-dropzone__close:hover {
  background: color-mix(in srgb, var(--wiki-text, currentColor) 8%, transparent);
  color: var(--wiki-text, inherit);
}

.wiki-media-dropzone__input {
  display: none;
}
</style>
