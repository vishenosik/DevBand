import { computed, onUnmounted, ref, watch } from 'vue'
import { wsURL } from '../api/http'
import { usePermissionsState } from './usePermissions'
import {
  createWikiDocument as createWikiDocumentRequest,
  createWikiSection as createWikiSectionRequest,
  deleteWikiDocument as deleteWikiDocumentRequest,
  deleteWikiSection as deleteWikiSectionRequest,
  fetchWikiDocument,
  fetchWikiTree,
  updateWikiDocument as updateWikiDocumentRequest,
  updateWikiSection as updateWikiSectionRequest,
} from '../api/wiki'
import {
  buildWikiTree,
  collectAncestorIds,
  findSectionNode,
  findSectionPath,
  toWikiDocument,
  type CreateWikiDocumentInput,
  type CreateWikiSectionInput,
  type UpdateWikiDocumentInput,
  type UpdateWikiSectionInput,
  type WikiDocument,
  type WikiDocumentSummary,
  type WikiSection,
  type WikiSocketEvent,
  type WikiTreeResponse,
} from '../types/wiki'

const RECONNECT_DELAY_MS = 3_000

export function useWiki() {
  const sections = ref<WikiSection[]>([])
  const documents = ref<WikiDocumentSummary[]>([])
  const currentDocument = ref<WikiDocument | null>(null)
  const loading = ref(true)
  const documentLoading = ref(false)
  const error = ref<string | null>(null)
  const connected = ref(false)

  const tree = computed(() => buildWikiTree(sections.value, documents.value))
  const hasContent = computed(() => sections.value.length > 0)

  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let allowedToConnect = false

  function upsertDocumentSummary(document: WikiDocument | WikiDocumentSummary) {
    const summary: WikiDocumentSummary = {
      id: document.id,
      section_id: document.section_id,
      title: document.title,
      updated_at: document.updated_at,
    }
    const index = documents.value.findIndex((item) => item.id === summary.id)
    if (index < 0) {
      documents.value = [...documents.value, summary]
      return
    }
    const next = documents.value.slice()
    next[index] = summary
    documents.value = next
  }

  function applyTree(data: WikiTreeResponse) {
    sections.value = (data.sections ?? []).map((section) => ({
      ...section,
      parent_id: section.parent_id ?? null,
    }))
    documents.value = data.documents ?? []
    const current = currentDocument.value
    if (current && !documents.value.some((item) => item.id === current.id)) {
      currentDocument.value = null
    }
  }

  function applyDocument(document: WikiDocument) {
    upsertDocumentSummary(document)
    if (currentDocument.value?.id === document.id) {
      currentDocument.value = document
    }
  }

  function forgetDocument(id: string) {
    documents.value = documents.value.filter((item) => item.id !== id)
    if (currentDocument.value?.id === id) {
      currentDocument.value = null
    }
  }

  function handleSocketEvent(msg: WikiSocketEvent) {
    if (msg.type === 'wiki_tree') {
      applyTree(msg.data)
      return
    }
    if (msg.type === 'wiki_document') {
      applyDocument(toWikiDocument(msg.data))
      return
    }
    if (msg.type === 'wiki_document_deleted') {
      forgetDocument(msg.data.id)
    }
  }

  function closeSocket() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (socket) {
      socket.onclose = null
      socket.close()
      socket = null
    }
    connected.value = false
  }

  function connect() {
    allowedToConnect = true
    closeSocket()
    void (async () => {
      if (!allowedToConnect) return
      const conn = new WebSocket(await wsURL())
      if (!allowedToConnect) {
        conn.close()
        return
      }
      socket = conn

      conn.onopen = () => {
        connected.value = true
        if (!loading.value) {
          void refresh()
        }
      }

      conn.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as WikiSocketEvent
          if (
            msg.type === 'wiki_tree' ||
            msg.type === 'wiki_document' ||
            msg.type === 'wiki_document_deleted'
          ) {
            handleSocketEvent(msg)
          }
        } catch (err) {
          console.error('Invalid wiki WebSocket message', err)
        }
      }

      conn.onclose = () => {
        connected.value = false
        if (socket === conn) socket = null
        scheduleReconnect()
      }

      conn.onerror = (ev) => {
        console.error('Wiki WebSocket connection error', ev)
      }
    })()
  }

  function scheduleReconnect() {
    if (!allowedToConnect || reconnectTimer) return
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      if (allowedToConnect) connect()
    }, RECONNECT_DELAY_MS)
  }

  function disconnect() {
    allowedToConnect = false
    closeSocket()
  }

  async function refresh() {
    loading.value = true
    try {
      applyTree(await fetchWikiTree())
      error.value = null
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Не удалось загрузить вики'
      console.error('Failed to load wiki', err)
    } finally {
      loading.value = false
    }
  }

  async function loadDocument(id: string) {
    documentLoading.value = true
    try {
      currentDocument.value = await fetchWikiDocument(id)
      error.value = null
      return currentDocument.value
    } catch (err) {
      currentDocument.value = null
      error.value = err instanceof Error ? err.message : 'Не удалось загрузить документ'
      throw err
    } finally {
      documentLoading.value = false
    }
  }

  function clearDocument() {
    currentDocument.value = null
  }

  async function createSection(input: CreateWikiSectionInput) {
    const section = await createWikiSectionRequest(input)
    await refresh()
    return section
  }

  async function renameSection(input: UpdateWikiSectionInput) {
    const section = await updateWikiSectionRequest(input)
    await refresh()
    return section
  }

  async function removeSection(id: string) {
    await deleteWikiSectionRequest(id)
    if (currentDocument.value && findSectionNode(tree.value, id)) {
      const path = findSectionPath(tree.value, currentDocument.value.section_id)
      if (path.some((node) => node.id === id)) {
        currentDocument.value = null
      }
    }
    await refresh()
  }

  async function createDocument(input: CreateWikiDocumentInput) {
    const document = await createWikiDocumentRequest(input)
    upsertDocumentSummary(document)
    return document
  }

  async function saveDocument(input: UpdateWikiDocumentInput) {
    const document = await updateWikiDocumentRequest(input)
    applyDocument(document)
    return document
  }

  async function removeDocument(id: string) {
    await deleteWikiDocumentRequest(id)
    forgetDocument(id)
  }

  function sectionPath(sectionId: string) {
    return findSectionPath(tree.value, sectionId)
  }

  function sectionNode(sectionId: string) {
    return findSectionNode(tree.value, sectionId)
  }

  function ancestorIds(sectionId: string) {
    return collectAncestorIds(tree.value, sectionId)
  }

  const { loaded, canViewWiki } = usePermissionsState()

  watch(
    () => loaded.value && canViewWiki.value,
    (allowed) => {
      if (!allowed) {
        disconnect()
        return
      }
      void refresh()
      connect()
    },
    { immediate: true },
  )

  onUnmounted(() => {
    disconnect()
  })

  return {
    sections,
    documents,
    tree,
    hasContent,
    currentDocument,
    loading,
    documentLoading,
    connected,
    error,
    refresh,
    loadDocument,
    clearDocument,
    createSection,
    renameSection,
    removeSection,
    createDocument,
    saveDocument,
    removeDocument,
    sectionPath,
    sectionNode,
    ancestorIds,
  }
}
