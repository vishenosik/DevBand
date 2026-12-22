<script setup lang="ts">
import { computed, h } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DropdownOption } from 'naive-ui'
import {
  AddOutline,
  ChevronForwardOutline,
  DocumentTextOutline,
  EllipsisVerticalOutline,
  FolderOpenOutline,
  FolderOutline,
} from '@vicons/ionicons5'
import { wikiDocumentKey, wikiSectionKey, type WikiTreeNode } from '../../types/wiki'

defineOptions({ name: 'WikiSectionTree' })

const props = withDefaults(
  defineProps<{
    nodes: WikiTreeNode[]
    selectedKey: string | null
    expandedKeys: string[]
    depth?: number
    canEdit?: boolean
  }>(),
  { canEdit: false },
)

const emit = defineEmits<{
  selectSection: [id: string]
  selectDocument: [id: string]
  toggle: [id: string]
  addSection: [parentId: string | null]
  addDocument: [sectionId: string]
  renameSection: [id: string]
  deleteSection: [id: string]
  deleteDocument: [id: string]
}>()

const { t } = useI18n()
const depth = computed(() => props.depth ?? 0)

const sectionMenuOptions = computed<DropdownOption[]>(() => [
  { label: t('wiki.addDocument'), key: 'add-document' },
  { label: t('wiki.addNestedSection'), key: 'add-section' },
  { label: t('wiki.rename'), key: 'rename' },
  { type: 'divider', key: 'divider' },
  {
    label: () => h('span', { style: 'color: var(--n-error-color)' }, t('common.delete')),
    key: 'delete',
  },
])

const documentMenuOptions = computed<DropdownOption[]>(() => [
  {
    label: () => h('span', { style: 'color: var(--n-error-color)' }, t('common.delete')),
    key: 'delete',
  },
])

function isExpanded(id: string) {
  return props.expandedKeys.includes(id)
}

function hasChildren(node: WikiTreeNode) {
  return node.children.length > 0 || node.documents.length > 0
}

function onSectionAction(sectionId: string, key: string | number) {
  if (key === 'add-document') {
    emit('addDocument', sectionId)
    return
  }
  if (key === 'add-section') {
    emit('addSection', sectionId)
    return
  }
  if (key === 'rename') {
    emit('renameSection', sectionId)
    return
  }
  if (key === 'delete') {
    emit('deleteSection', sectionId)
  }
}

function onDocumentAction(documentId: string, key: string | number) {
  if (key === 'delete') {
    emit('deleteDocument', documentId)
  }
}
</script>

<template>
  <div class="wiki-tree" :class="{ 'wiki-tree--nested': depth > 0 }">
    <div v-for="node in nodes" :key="node.id" class="wiki-tree__branch">
      <div
        class="wiki-tree__row"
        :class="{ 'wiki-tree__row--active': selectedKey === wikiSectionKey(node.id) }"
      >
        <button
          type="button"
          class="wiki-tree__chevron"
          :class="{ 'wiki-tree__chevron--hidden': !hasChildren(node) }"
          :aria-expanded="isExpanded(node.id)"
          :aria-label="isExpanded(node.id) ? $t('wiki.collapseSection') : $t('wiki.expandSection')"
          :disabled="!hasChildren(node)"
          @click.stop="emit('toggle', node.id)"
        >
          <n-icon
            size="16"
            class="wiki-tree__chevron-icon"
            :class="{ 'wiki-tree__chevron-icon--open': isExpanded(node.id) }"
          >
            <ChevronForwardOutline />
          </n-icon>
        </button>

        <button type="button" class="wiki-tree__main" @click="emit('selectSection', node.id)">
          <n-icon size="18" class="wiki-tree__icon">
            <FolderOpenOutline v-if="isExpanded(node.id)" />
            <FolderOutline v-else />
          </n-icon>
          <span class="wiki-tree__title">{{ node.title }}</span>
        </button>

        <n-dropdown
          v-if="canEdit"
          trigger="click"
          placement="bottom-end"
          :options="sectionMenuOptions"
          @select="(key: string | number) => onSectionAction(node.id, key)"
        >
          <n-button
            quaternary
            circle
            size="tiny"
            class="wiki-tree__more"
            :aria-label="$t('wiki.sectionActions')"
            @click.stop
          >
            <template #icon>
              <n-icon size="16"><EllipsisVerticalOutline /></n-icon>
            </template>
          </n-button>
        </n-dropdown>
      </div>

      <div v-if="isExpanded(node.id) && hasChildren(node)" class="wiki-tree__children">
        <WikiSectionTree
          :nodes="node.children"
          :selected-key="selectedKey"
          :expanded-keys="expandedKeys"
          :depth="depth + 1"
          :can-edit="canEdit"
          @select-section="emit('selectSection', $event)"
          @select-document="emit('selectDocument', $event)"
          @toggle="emit('toggle', $event)"
          @add-section="emit('addSection', $event)"
          @add-document="emit('addDocument', $event)"
          @rename-section="emit('renameSection', $event)"
          @delete-section="emit('deleteSection', $event)"
          @delete-document="emit('deleteDocument', $event)"
        />

        <div
          v-for="document in node.documents"
          :key="document.id"
          class="wiki-tree__row wiki-tree__row--document"
          :class="{ 'wiki-tree__row--active': selectedKey === wikiDocumentKey(document.id) }"
        >
          <span class="wiki-tree__chevron wiki-tree__chevron--hidden" />
          <button
            type="button"
            class="wiki-tree__main"
            @click="emit('selectDocument', document.id)"
          >
            <n-icon size="18" class="wiki-tree__icon">
              <DocumentTextOutline />
            </n-icon>
            <span class="wiki-tree__title">{{ document.title }}</span>
          </button>
          <n-dropdown
            v-if="canEdit"
            trigger="click"
            placement="bottom-end"
            :options="documentMenuOptions"
            @select="(key: string | number) => onDocumentAction(document.id, key)"
          >
            <n-button
              quaternary
              circle
              size="tiny"
              class="wiki-tree__more"
              :aria-label="$t('wiki.documentActions')"
              @click.stop
            >
              <template #icon>
                <n-icon size="16"><EllipsisVerticalOutline /></n-icon>
              </template>
            </n-button>
          </n-dropdown>
        </div>
      </div>
    </div>

    <button
      v-if="depth === 0 && canEdit"
      type="button"
      class="wiki-tree__add"
      @click="emit('addSection', null)"
    >
      <n-icon size="18"><AddOutline /></n-icon>
      <span>{{ $t('wiki.addSection') }}</span>
    </button>
  </div>
</template>

<style scoped>
.wiki-tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.wiki-tree--nested {
  padding-left: 12px;
}

.wiki-tree__row {
  display: flex;
  align-items: center;
  min-height: 36px;
  border-radius: var(--radius);
  color: var(--wiki-text, inherit);
}

.wiki-tree__row:hover {
  background: color-mix(in srgb, var(--wiki-primary, var(--n-primary-color)) 8%, transparent);
}

.wiki-tree__row--active {
  color: var(--wiki-primary, var(--n-primary-color));
  background: color-mix(in srgb, var(--wiki-primary, var(--n-primary-color)) 12%, transparent);
}

.wiki-tree__chevron,
.wiki-tree__main,
.wiki-tree__add {
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.wiki-tree__chevron {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 32px;
  padding: 0;
}

.wiki-tree__chevron:disabled {
  cursor: default;
}

.wiki-tree__chevron--hidden {
  visibility: hidden;
  pointer-events: none;
}

.wiki-tree__chevron-icon {
  transition: transform 0.16s ease;
}

.wiki-tree__chevron-icon--open {
  transform: rotate(90deg);
}

.wiki-tree__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 36px;
  padding: 0 4px 0 0;
  text-align: left;
}

.wiki-tree__icon {
  flex-shrink: 0;
  opacity: 0.85;
  color: inherit;
}

.wiki-tree__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wiki-tree__more {
  flex-shrink: 0;
  opacity: 0;
}

.wiki-tree__row:hover .wiki-tree__more,
.wiki-tree__row:focus-within .wiki-tree__more,
.wiki-tree__row--active .wiki-tree__more {
  opacity: 1;
}

.wiki-tree__add {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 36px;
  margin-top: 8px;
  padding: 0 10px;
  border-radius: var(--radius);
  color: var(--wiki-text-3, var(--n-text-color-3));
}

.wiki-tree__add:hover {
  color: var(--wiki-primary, var(--n-primary-color));
  background: color-mix(in srgb, var(--wiki-primary, var(--n-primary-color)) 8%, transparent);
}
</style>
