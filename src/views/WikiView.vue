<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { fallbackError } from '../i18n'
import type { JSONContent } from '@tiptap/core'
import { useThemeVars } from 'naive-ui'
import {
  BookOutline,
  CreateOutline,
  DocumentTextOutline,
  DownloadOutline,
  FolderOutline,
  ListOutline,
} from '@vicons/ionicons5'
import {
  AppToolbarButton,
  AppToolbarGroup,
  AppToolbarHost,
  AppToolbarRail,
  AppToolbarReveal,
} from '@app-toolbar'
import PageLayout from '../components/base/PageLayout.vue'
import WikiEditor from '../components/wiki/WikiEditor.vue'
import WikiSectionModal from '../components/wiki/WikiSectionModal.vue'
import WikiSectionTree from '../components/wiki/WikiSectionTree.vue'
import { useMobileLayout } from '../composables/useMobileLayout'
import { usePermissionsState } from '../composables/usePermissions'
import { useWiki } from '../composables/useWiki'
import {
  WIKI_EDITOR_TOOLBAR_HOST_ID,
  wikiDocumentKey,
  wikiSectionKey,
  type WikiSection,
} from '../types/wiki'
import { formatDate } from '../utils/formatDate'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { isMobile } = useMobileLayout()
const { loaded, canViewWiki, canEditWiki } = usePermissionsState()
const themeVars = useThemeVars()
const wikiStyle = computed(() => ({
  '--wiki-text': themeVars.value.textColor1,
  '--wiki-text-2': themeVars.value.textColor2,
  '--wiki-text-3': themeVars.value.textColor3,
  '--wiki-primary': themeVars.value.primaryColor,
  '--wiki-divider': themeVars.value.dividerColor,
  '--wiki-card': themeVars.value.cardColor,
  '--app-toolbar-surface': themeVars.value.cardColor,
  '--app-toolbar-border': themeVars.value.dividerColor,
  color: themeVars.value.textColor1,
}))
const {
  tree,
  hasContent,
  currentDocument,
  loading,
  documentLoading,
  error,
  documents,
  refresh,
  loadDocument,
  clearDocument,
  createSection,
  renameSection,
  removeSection,
  createDocument,
  saveDocument,
  removeDocument,
  sectionNode,
  ancestorIds,
} = useWiki()

const treeOpen = ref(false)
const treeVisible = ref(true)
const expandedKeys = ref<string[]>([])
const initializedExpanded = ref(false)
const isTreeShown = computed(() => (isMobile.value ? treeOpen.value : treeVisible.value))

function toggleTree() {
  if (isMobile.value) {
    treeOpen.value = !treeOpen.value
    return
  }
  treeVisible.value = !treeVisible.value
}

const showSectionModal = ref(false)
const sectionModalParentId = ref<string | null>(null)
const editingSection = ref<WikiSection | null>(null)
const sectionSaving = ref(false)
const sectionModalError = ref<string | null>(null)

const showDeleteModal = ref(false)
const deletingSection = ref<WikiSection | null>(null)
const deletingDocumentId = ref<string | null>(null)
const deletingDocumentTitle = ref('')
const deleting = ref(false)

const actionError = ref<string | null>(null)
const wikiEditor = ref<{
  flushSave: () => void
  exportMarkdown: () => void
} | null>(null)
const documentEditing = ref(false)
const openDocumentInEdit = ref(false)

function persistOpenDocument() {
  wikiEditor.value?.flushSave()
}

function toggleDocumentEditing() {
  if (!canEditWiki.value) return
  if (documentEditing.value) {
    persistOpenDocument()
    documentEditing.value = false
    return
  }
  documentEditing.value = true
}

function onMarkdownError(message: string) {
  actionError.value = message
}

function exportCurrentMarkdown() {
  wikiEditor.value?.exportMarkdown()
}

const selectedSectionId = computed(() => {
  const value = route.params.sectionId
  return typeof value === 'string' ? value : null
})

const selectedDocumentId = computed(() => {
  const value = route.params.documentId
  return typeof value === 'string' ? value : null
})

const selectedKey = computed(() => {
  if (selectedDocumentId.value) return wikiDocumentKey(selectedDocumentId.value)
  if (selectedSectionId.value) return wikiSectionKey(selectedSectionId.value)
  return null
})

const selectedSection = computed(() => {
  const id = selectedSectionId.value
  return id ? sectionNode(id) : null
})

const sectionPage = computed(() => {
  if (selectedDocumentId.value) return null
  if (selectedSectionId.value) {
    const node = selectedSection.value
    if (!node) return null
    return {
      id: node.id as string | null,
      title: node.title,
      children: node.children,
      documents: node.documents,
    }
  }
  return {
    id: null as string | null,
    title: t('wiki.title'),
    children: tree.value,
    documents: [],
  }
})

const sectionEmptyDescription = computed(() =>
  sectionPage.value?.id
    ? t('wiki.emptySection')
    : t('wiki.emptyTree'),
)

const addSectionLabel = computed(() =>
  sectionPage.value?.id ? t('wiki.nestedSection') : t('wiki.section'),
)

const sectionModalParentTitle = computed(() => {
  if (!sectionModalParentId.value) return null
  return sectionNode(sectionModalParentId.value)?.title ?? null
})

const deleteTitle = computed(() => {
  if (deletingSection.value) return t('wiki.deleteSectionTitle')
  return t('wiki.deleteDocumentTitle')
})

const deleteMessage = computed(() => {
  if (deletingSection.value) {
    return t('wiki.deleteSectionConfirm', { title: deletingSection.value.title })
  }
  return t('wiki.deleteDocumentConfirm', { title: deletingDocumentTitle.value })
})

function openWikiRoot() {
  persistOpenDocument()
  treeOpen.value = false
  void router.replace({ name: 'wiki' })
}

function openSection(id: string) {
  persistOpenDocument()
  treeOpen.value = false
  void router.replace({ name: 'wiki-section', params: { sectionId: id } })
}

function addPageSection() {
  openCreateSection(sectionPage.value?.id ?? null)
}

function addPageDocument() {
  const id = sectionPage.value?.id
  if (!id) return
  void addDocument(id)
}

function openDocument(id: string) {
  persistOpenDocument()
  treeOpen.value = false
  void router.replace({ name: 'wiki-document', params: { documentId: id } })
}

function toggleExpanded(id: string) {
  expandedKeys.value = expandedKeys.value.includes(id)
    ? expandedKeys.value.filter((key) => key !== id)
    : [...expandedKeys.value, id]
}

function ensureExpanded(sectionId: string | null) {
  if (!sectionId) return
  const ancestors = ancestorIds(sectionId)
  const next = new Set(expandedKeys.value)
  for (const id of ancestors) next.add(id)
  expandedKeys.value = [...next]
}

function openCreateSection(parentId: string | null) {
  editingSection.value = null
  sectionModalParentId.value = parentId
  sectionModalError.value = null
  showSectionModal.value = true
}

function openRenameSection(id: string) {
  const node = sectionNode(id)
  if (!node) return
  editingSection.value = {
    id: node.id,
    parent_id: node.parent_id,
    title: node.title,
    sort_order: node.sort_order,
    created_at: '',
    updated_at: '',
  }
  sectionModalParentId.value = node.parent_id
  sectionModalError.value = null
  showSectionModal.value = true
}

async function onSectionSubmit(title: string) {
  if (sectionSaving.value) return
  sectionSaving.value = true
  sectionModalError.value = null
  actionError.value = null
  try {
    if (editingSection.value) {
      await renameSection({ id: editingSection.value.id, title })
    } else {
      const section = await createSection({
        parent_id: sectionModalParentId.value,
        title,
      })
      if (sectionModalParentId.value) {
        ensureExpanded(sectionModalParentId.value)
      }
      openSection(section.id)
    }
    showSectionModal.value = false
  } catch (e) {
    sectionModalError.value = fallbackError(e, 'wiki.saveSectionError')
  } finally {
    sectionSaving.value = false
  }
}

async function addDocument(sectionId: string) {
  persistOpenDocument()
  actionError.value = null
  try {
    const document = await createDocument({
      section_id: sectionId,
      title: t('wiki.newDocument'),
    })
    ensureExpanded(sectionId)
    openDocumentInEdit.value = true
    openDocument(document.id)
  } catch (e) {
    actionError.value = fallbackError(e, 'wiki.createDocumentError')
  }
}

function confirmDeleteSection(id: string) {
  const node = sectionNode(id)
  if (!node) return
  deletingSection.value = {
    id: node.id,
    parent_id: node.parent_id,
    title: node.title,
    sort_order: node.sort_order,
    created_at: '',
    updated_at: '',
  }
  deletingDocumentId.value = null
  deletingDocumentTitle.value = ''
  showDeleteModal.value = true
}

function confirmDeleteDocument(id: string) {
  const summary = documents.value.find((item) => item.id === id)
  deletingSection.value = null
  deletingDocumentId.value = id
  deletingDocumentTitle.value = summary?.title ?? currentDocument.value?.title ?? t('wiki.document')
  showDeleteModal.value = true
}

async function onConfirmDelete() {
  if (deleting.value) return
  deleting.value = true
  actionError.value = null
  try {
    if (deletingSection.value) {
      const id = deletingSection.value.id
      const parentId = deletingSection.value.parent_id
      await removeSection(id)
      const sectionGone = selectedSectionId.value === id || (
        selectedSectionId.value != null && !sectionNode(selectedSectionId.value)
      )
      const documentGone =
        selectedDocumentId.value != null &&
        !documents.value.some((item) => item.id === selectedDocumentId.value)
      if (sectionGone || documentGone) {
        if (parentId) openSection(parentId)
        else void router.replace({ name: 'wiki' })
      }
    } else if (deletingDocumentId.value) {
      const id = deletingDocumentId.value
      const sectionId =
        documents.value.find((item) => item.id === id)?.section_id ??
        currentDocument.value?.section_id ??
        null
      await removeDocument(id)
      if (selectedDocumentId.value === id) {
        if (sectionId) openSection(sectionId)
        else void router.replace({ name: 'wiki' })
      }
    }
    showDeleteModal.value = false
    deletingSection.value = null
    deletingDocumentId.value = null
    return true
  } catch (e) {
    actionError.value = fallbackError(e, 'wiki.deleteError')
    return false
  } finally {
    deleting.value = false
  }
}

async function onSaveDocument(payload: { id: string; title: string; content: JSONContent }) {
  const current = currentDocument.value
  if (current?.id === payload.id) {
    const titleUnchanged = payload.title === current.title
    const contentUnchanged = JSON.stringify(payload.content) === JSON.stringify(current.content)
    if (titleUnchanged && contentUnchanged) return
  }

  actionError.value = null
  try {
    await saveDocument({
      id: payload.id,
      title: payload.title,
      content: payload.content,
    })
  } catch (e) {
    actionError.value = fallbackError(e, 'wiki.saveDocumentError')
  }
}

watch(
  tree,
  (nodes) => {
    if (initializedExpanded.value || !nodes.length) return
    expandedKeys.value = nodes.map((node) => node.id)
    initializedExpanded.value = true
  },
  { immediate: true },
)

watch(
  [selectedSectionId, selectedDocumentId, () => currentDocument.value?.section_id, tree],
  () => {
    const sectionId = selectedSectionId.value ?? currentDocument.value?.section_id ?? null
    ensureExpanded(sectionId)
  },
)

watch(
  selectedDocumentId,
  async (id) => {
    documentEditing.value =
      Boolean(id) && openDocumentInEdit.value && canEditWiki.value
    openDocumentInEdit.value = false
    if (!id) {
      clearDocument()
      return
    }
    const requestId = id
    try {
      await loadDocument(requestId)
    } catch {
      // error is stored on the composable
    }
    if (selectedDocumentId.value !== requestId) {
      clearDocument()
    }
  },
  { immediate: true },
)

onMounted(() => {
  void refresh()
})
</script>

<template>
  <AccessDenied v-if="loaded && !canViewWiki" />
  <PageLayout v-else>
    <template #header>
      <div class="wiki-page-header" :style="wikiStyle">
        <button
          type="button"
          class="wiki-page-header__title"
          :aria-label="$t('wiki.rootAria')"
          @click="openWikiRoot"
        >
          <n-icon
            :size="28"
            color="var(--n-primary-color)"
            style="display: flex; align-items: center; line-height: 1;"
          >
            <BookOutline />
          </n-icon>
          <n-h1 style="margin: 0">{{ $t('wiki.title') }}</n-h1>
        </button>
        <AppToolbarRail centered class="wiki-page-header__toolbar">
          <AppToolbarGroup key="wiki-nav" :aria-label="$t('common.sections')">
            <AppToolbarButton
              :type="isTreeShown ? 'primary' : 'default'"
              :aria-pressed="isTreeShown"
              :aria-label="isTreeShown ? $t('common.hideSections') : $t('common.showSections')"
              :title="isTreeShown ? $t('common.hideSections') : $t('common.showSections')"
              @click="toggleTree"
            >
              <template #icon>
                <n-icon :size="20"><ListOutline /></n-icon>
              </template>
            </AppToolbarButton>
            <AppToolbarReveal
              mode="inset"
              :visible="Boolean(selectedDocumentId && currentDocument && !documentEditing)"
            >
              <AppToolbarButton
                :aria-label="$t('wiki.exportMarkdown')"
                :title="$t('wiki.exportMarkdown')"
                @click="exportCurrentMarkdown"
              >
                <template #icon>
                  <n-icon :size="20"><DownloadOutline /></n-icon>
                </template>
              </AppToolbarButton>
            </AppToolbarReveal>
            <AppToolbarReveal
              mode="inset"
              :visible="Boolean(selectedDocumentId && currentDocument) && canEditWiki"
            >
              <AppToolbarButton
                :type="documentEditing ? 'primary' : 'default'"
                :aria-pressed="documentEditing"
                :aria-label="$t('common.edit')"
                :title="$t('common.edit')"
                @click="toggleDocumentEditing"
              >
                <template #icon>
                  <n-icon :size="20"><CreateOutline /></n-icon>
                </template>
              </AppToolbarButton>
            </AppToolbarReveal>
          </AppToolbarGroup>
          <AppToolbarReveal :visible="!selectedDocumentId && canEditWiki">
            <AppToolbarGroup :aria-label="$t('wiki.sectionActions')">
              <AppToolbarButton
                :aria-label="addSectionLabel"
                :title="addSectionLabel"
                @click="addPageSection"
              >
                <template #icon>
                  <n-icon :size="20"><FolderOutline /></n-icon>
                </template>
              </AppToolbarButton>
              <AppToolbarReveal mode="inset" :visible="Boolean(sectionPage?.id)">
                <AppToolbarButton
                  :aria-label="$t('wiki.document')"
                  :title="$t('wiki.document')"
                  @click="addPageDocument"
                >
                  <template #icon>
                    <n-icon :size="20"><DocumentTextOutline /></n-icon>
                  </template>
                </AppToolbarButton>
              </AppToolbarReveal>
            </AppToolbarGroup>
          </AppToolbarReveal>
          <AppToolbarHost
            v-if="selectedDocumentId && !isMobile"
            :host-id="WIKI_EDITOR_TOOLBAR_HOST_ID"
            :hide-when-empty="false"
          />
        </AppToolbarRail>
      </div>
    </template>

    <div class="wiki-shell" :style="wikiStyle">
      <Transition name="wiki-tree">
        <aside v-if="!isMobile && treeVisible" class="wiki-shell__tree">
          <n-scrollbar class="wiki-shell__tree-scroll">
            <div class="wiki-shell__tree-inner">
              <n-spin v-if="loading && !hasContent" style="padding: 24px 0" />
              <n-empty
                v-else-if="!hasContent"
                :description="$t('wiki.emptyTree')"
                size="small"
              />
              <WikiSectionTree
                v-else
                :nodes="tree"
                :selected-key="selectedKey"
                :expanded-keys="expandedKeys"
                :can-edit="canEditWiki"
                @select-section="openSection"
                @select-document="openDocument"
                @toggle="toggleExpanded"
                @add-section="openCreateSection"
                @add-document="addDocument"
                @rename-section="openRenameSection"
                @delete-section="confirmDeleteSection"
                @delete-document="confirmDeleteDocument"
              />
            </div>
          </n-scrollbar>
        </aside>
      </Transition>

      <section class="wiki-shell__main">
        <n-alert v-if="actionError || error" type="error" style="margin: 12px 16px 0">
          {{ actionError ?? error }}
        </n-alert>

        <div v-if="selectedDocumentId" class="wiki-shell__editor">
          <n-spin v-if="documentLoading && !currentDocument" class="wiki-shell__spin" />
          <WikiEditor
            v-else-if="currentDocument"
            :key="currentDocument.id"
            ref="wikiEditor"
            :document="currentDocument"
            :editable="documentEditing"
            @save="onSaveDocument"
            @markdown-error="onMarkdownError"
          />
          <div v-else class="wiki-shell__empty">
            <n-empty :description="error || $t('errors.wikiDocumentNotFound')">
              <template #extra>
                <n-button type="primary" @click="openWikiRoot">{{ $t('wiki.backToSections') }}</n-button>
              </template>
            </n-empty>
          </div>
        </div>

        <div v-else-if="sectionPage" class="wiki-shell__section">
          <n-h2 class="wiki-shell__section-title">{{ sectionPage.title }}</n-h2>

          <n-spin v-if="loading && !hasContent" style="margin-top: 48px" />
          <n-empty
            v-else-if="!sectionPage.children.length && !sectionPage.documents.length"
            :description="sectionEmptyDescription"
            style="margin-top: 48px"
          >
            <template #extra>
              <n-button
                v-if="sectionPage.id && canEditWiki"
                type="primary"
                @click="addPageDocument"
              >
                {{ $t('wiki.createDocument') }}
              </n-button>
              <n-button v-else-if="canEditWiki" type="primary" @click="addPageSection">
                {{ $t('wiki.createSection') }}
              </n-button>
            </template>
          </n-empty>

          <div v-else class="wiki-shell__cards">
            <button
              v-for="child in sectionPage.children"
              :key="child.id"
              type="button"
              class="wiki-card"
              @click="openSection(child.id)"
            >
              <n-icon size="22" class="wiki-card__icon"><FolderOutline /></n-icon>
              <div class="wiki-card__body">
                <div class="wiki-card__title">{{ child.title }}</div>
                <n-text depth="3">
                  {{ $t('wiki.nestedCount', { n: child.children.length + child.documents.length }) }}
                </n-text>
              </div>
            </button>
            <button
              v-for="document in sectionPage.documents"
              :key="document.id"
              type="button"
              class="wiki-card"
              @click="openDocument(document.id)"
            >
              <n-icon size="22" class="wiki-card__icon"><DocumentTextOutline /></n-icon>
              <div class="wiki-card__body">
                <div class="wiki-card__title">{{ document.title }}</div>
                <n-text depth="3">{{ $t('wiki.updated', { date: formatDate(document.updated_at) }) }}</n-text>
              </div>
            </button>
          </div>
        </div>

        <div v-else class="wiki-shell__empty">
          <n-empty :description="$t('wiki.sectionNotFound')">
            <template #extra>
              <n-button type="primary" @click="openWikiRoot">{{ $t('wiki.backToSections') }}</n-button>
            </template>
          </n-empty>
        </div>
      </section>
    </div>

    <n-drawer v-model:show="treeOpen" placement="left" :width="300">
      <n-drawer-content :title="$t('common.sections')" closable :native-scrollbar="false">
        <WikiSectionTree
          :nodes="tree"
          :selected-key="selectedKey"
          :expanded-keys="expandedKeys"
          :can-edit="canEditWiki"
          @select-section="openSection"
          @select-document="openDocument"
          @toggle="toggleExpanded"
          @add-section="openCreateSection"
          @add-document="addDocument"
          @rename-section="openRenameSection"
          @delete-section="confirmDeleteSection"
          @delete-document="confirmDeleteDocument"
        />
      </n-drawer-content>
    </n-drawer>

    <WikiSectionModal
      v-model:show="showSectionModal"
      :section="editingSection"
      :parent-title="sectionModalParentTitle"
      :saving="sectionSaving"
      :error="sectionModalError"
      @submit="onSectionSubmit"
    />

    <n-modal
      v-model:show="showDeleteModal"
      preset="dialog"
      type="warning"
      :title="deleteTitle"
      :positive-text="deleting ? $t('wiki.deleting') : $t('common.delete')"
      :negative-text="$t('common.cancel')"
      :loading="deleting"
      @positive-click="onConfirmDelete"
    >
      {{ deleteMessage }}
    </n-modal>
  </PageLayout>
</template>

<style scoped>
.wiki-page-header {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 2.25rem;
}

.wiki-page-header__title {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.wiki-page-header__toolbar {
  pointer-events: none;
}

.wiki-page-header__toolbar :deep(.app-toolbar__group),
.wiki-page-header__toolbar :deep(.app-toolbar__btn),
.wiki-page-header__toolbar :deep(.app-toolbar-host) {
  pointer-events: auto;
}

.wiki-shell {
  display: flex;
  align-items: flex-start;
  box-sizing: border-box;
  margin: -24px -32px -32px;
  min-height: calc(100vh - 5rem);
}

.wiki-shell__tree {
  width: 280px;
  flex-shrink: 0;
  position: sticky;
  top: var(--page-header-height, 4rem);
  align-self: flex-start;
  height: calc(100vh - var(--page-header-height, 4rem));
  max-height: calc(100vh - var(--page-header-height, 4rem));
  overflow: hidden;
  background: transparent;
  color: var(--wiki-text, inherit);
  z-index: 1;
}

.wiki-shell__tree-scroll {
  height: 100%;
}

.wiki-shell__tree-scroll :deep(.n-scrollbar-container) {
  max-height: 100%;
}

.wiki-shell__tree-inner {
  width: 280px;
  padding: 8px 12px 24px;
  box-sizing: border-box;
}

.wiki-tree-enter-active,
.wiki-tree-leave-active {
  overflow: hidden;
  transition:
    width 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.24s ease,
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.wiki-tree-enter-active .wiki-shell__tree-inner,
.wiki-tree-leave-active .wiki-shell__tree-inner {
  transition:
    opacity 0.24s ease,
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.wiki-tree-enter-from,
.wiki-tree-leave-to {
  width: 0;
  opacity: 0;
  transform: translateX(-16px);
}

.wiki-tree-enter-from .wiki-shell__tree-inner,
.wiki-tree-leave-to .wiki-shell__tree-inner {
  opacity: 0;
  transform: translateX(-8px) scale(0.98);
  transform-origin: left center;
}

.wiki-shell__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.wiki-shell__editor,
.wiki-shell__section,
.wiki-shell__empty,
.wiki-shell__spin {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.wiki-shell__section {
  padding: 8px 24px 32px;
}

.wiki-shell__section-title {
  margin: 12px 0 24px;
}

.wiki-shell__cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

.wiki-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--wiki-divider, var(--n-divider-color));
  border-radius: 12px;
  background: var(--wiki-card, var(--n-card-color));
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.wiki-card:hover {
  border-color: var(--wiki-primary, var(--n-primary-color));
}

.wiki-card__icon {
  color: var(--wiki-primary, var(--n-primary-color));
  margin-top: 2px;
}

.wiki-card__title {
  font-weight: 600;
  margin-bottom: 4px;
}

.wiki-shell__empty {
  align-items: center;
  justify-content: center;
  min-height: 40vh;
}

@media (max-width: 768px) {
  .wiki-shell {
    margin: -16px;
    min-height: 0;
  }

  .wiki-shell__section {
    padding: 8px 16px 24px;
  }
}
</style>
