import type { JSONContent } from '@tiptap/core'
import { collatorLocale } from '../i18n/dates'

export interface WikiSection {
  id: string
  parent_id: string | null
  title: string
  sort_order: number
  created_at: string
  updated_at: string
}

export interface WikiDocumentSummary {
  id: string
  section_id: string
  title: string
  updated_at: string
}

export interface WikiDocument extends WikiDocumentSummary {
  content: JSONContent
  created_at: string
}

export interface WikiTreeNode {
  id: string
  parent_id: string | null
  title: string
  sort_order: number
  children: WikiTreeNode[]
  documents: WikiDocumentSummary[]
}

export interface WikiTreeResponse {
  sections: WikiSection[]
  documents: WikiDocumentSummary[]
}

export interface CreateWikiSectionInput {
  parent_id?: string | null
  title: string
}

export interface UpdateWikiSectionInput {
  id: string
  title: string
}

export interface CreateWikiDocumentInput {
  section_id: string
  title: string
  content?: JSONContent
}

export interface UpdateWikiDocumentInput {
  id: string
  title?: string
  content?: JSONContent
}

export { APP_TOOLBAR_HOST_ID as WIKI_EDITOR_TOOLBAR_HOST_ID } from '../packages/app-toolbar/constants'

export const EMPTY_WIKI_DOC: JSONContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
}

export interface WikiDocumentWire {
  id: string
  section_id: string
  title: string
  content: string | JSONContent
  created_at: string
  updated_at: string
}

export interface WikiTreeSocketEvent {
  type: 'wiki_tree'
  data: WikiTreeResponse
}

export interface WikiDocumentSocketEvent {
  type: 'wiki_document'
  data: WikiDocumentWire
}

export interface WikiDocumentDeletedSocketEvent {
  type: 'wiki_document_deleted'
  data: { id: string }
}

export type WikiSocketEvent =
  | WikiTreeSocketEvent
  | WikiDocumentSocketEvent
  | WikiDocumentDeletedSocketEvent

export function parseWikiDocumentContent(raw: unknown): JSONContent {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as JSONContent
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (parsed && typeof parsed === 'object') {
        return parsed as JSONContent
      }
    } catch {
      // fall through to empty document
    }
  }
  return EMPTY_WIKI_DOC
}

export function serializeWikiDocumentContent(content: JSONContent): string {
  return JSON.stringify(content)
}

export function toWikiDocument(raw: WikiDocumentWire): WikiDocument {
  return {
    id: raw.id,
    section_id: raw.section_id,
    title: raw.title,
    content: parseWikiDocumentContent(raw.content),
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  }
}

export function wikiSectionKey(id: string) {
  return `section:${id}`
}

export function wikiDocumentKey(id: string) {
  return `document:${id}`
}

export function buildWikiTree(
  sections: WikiSection[],
  documents: WikiDocumentSummary[],
): WikiTreeNode[] {
  const byParent = new Map<string | null, WikiSection[]>()
  for (const section of sections) {
    const key = section.parent_id
    const list = byParent.get(key) ?? []
    list.push(section)
    byParent.set(key, list)
  }

  for (const list of byParent.values()) {
    list.sort(
      (a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title, collatorLocale()),
    )
  }

  const docsBySection = new Map<string, WikiDocumentSummary[]>()
  for (const document of documents) {
    const list = docsBySection.get(document.section_id) ?? []
    list.push(document)
    docsBySection.set(document.section_id, list)
  }

  for (const list of docsBySection.values()) {
    list.sort((a, b) => a.title.localeCompare(b.title, collatorLocale()))
  }

  function walk(parentId: string | null): WikiTreeNode[] {
    return (byParent.get(parentId) ?? []).map((section) => ({
      id: section.id,
      parent_id: section.parent_id,
      title: section.title,
      sort_order: section.sort_order,
      children: walk(section.id),
      documents: docsBySection.get(section.id) ?? [],
    }))
  }

  return walk(null)
}

export function findSectionPath(tree: WikiTreeNode[], sectionId: string): WikiTreeNode[] {
  function walk(nodes: WikiTreeNode[], acc: WikiTreeNode[]): WikiTreeNode[] | null {
    for (const node of nodes) {
      const next = [...acc, node]
      if (node.id === sectionId) return next
      const found = walk(node.children, next)
      if (found) return found
    }
    return null
  }

  return walk(tree, []) ?? []
}

export function findSectionNode(tree: WikiTreeNode[], sectionId: string): WikiTreeNode | null {
  const path = findSectionPath(tree, sectionId)
  return path[path.length - 1] ?? null
}

export function collectAncestorIds(tree: WikiTreeNode[], sectionId: string): string[] {
  return findSectionPath(tree, sectionId).map((node) => node.id)
}
