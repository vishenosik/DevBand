import { t } from '@/i18n'
import { graphqlRequest } from './graphql'
import { formatPayloadErrors } from './services'
import type { UserError } from '../types/services'
import {
  EMPTY_WIKI_DOC,
  serializeWikiDocumentContent,
  toWikiDocument,
  type CreateWikiDocumentInput,
  type CreateWikiSectionInput,
  type UpdateWikiDocumentInput,
  type UpdateWikiSectionInput,
  type WikiDocument,
  type WikiDocumentWire,
  type WikiSection,
  type WikiTreeResponse,
} from '../types/wiki'

const WIKI_SECTION_FIELDS = `
  id
  parent_id
  title
  sort_order
  created_at
  updated_at
`

const WIKI_DOCUMENT_SUMMARY_FIELDS = `
  id
  section_id
  title
  updated_at
`

const WIKI_DOCUMENT_FIELDS = `
  id
  section_id
  title
  content
  created_at
  updated_at
`

const WIKI_TREE_QUERY = `
  query WikiTree {
    wiki_tree {
      sections { ${WIKI_SECTION_FIELDS} }
      documents { ${WIKI_DOCUMENT_SUMMARY_FIELDS} }
    }
  }
`

const WIKI_DOCUMENT_QUERY = `
  query WikiDocument($id: ID!) {
    wiki_document(id: $id) { ${WIKI_DOCUMENT_FIELDS} }
  }
`

const CREATE_WIKI_SECTION_MUTATION = `
  mutation CreateWikiSection($input: CreateWikiSectionInput!) {
    create_wiki_section(input: $input) {
      section { ${WIKI_SECTION_FIELDS} }
      errors { message code field }
    }
  }
`

const UPDATE_WIKI_SECTION_MUTATION = `
  mutation UpdateWikiSection($input: UpdateWikiSectionInput!) {
    update_wiki_section(input: $input) {
      section { ${WIKI_SECTION_FIELDS} }
      errors { message code field }
    }
  }
`

const DELETE_WIKI_SECTION_MUTATION = `
  mutation DeleteWikiSection($id: ID!) {
    delete_wiki_section(id: $id) {
      success
      errors { message code field }
    }
  }
`

const CREATE_WIKI_DOCUMENT_MUTATION = `
  mutation CreateWikiDocument($input: CreateWikiDocumentInput!) {
    create_wiki_document(input: $input) {
      document { ${WIKI_DOCUMENT_FIELDS} }
      errors { message code field }
    }
  }
`

const UPDATE_WIKI_DOCUMENT_MUTATION = `
  mutation UpdateWikiDocument($input: UpdateWikiDocumentInput!) {
    update_wiki_document(input: $input) {
      document { ${WIKI_DOCUMENT_FIELDS} }
      errors { message code field }
    }
  }
`

const DELETE_WIKI_DOCUMENT_MUTATION = `
  mutation DeleteWikiDocument($id: ID!) {
    delete_wiki_document(id: $id) {
      success
      errors { message code field }
    }
  }
`

interface PayloadErrors {
  errors: UserError[]
}

interface WikiSectionPayload extends PayloadErrors {
  section: WikiSection | null
}

interface WikiDocumentPayload extends PayloadErrors {
  document: WikiDocumentWire | null
}

interface DeletePayload extends PayloadErrors {
  success: boolean
}

function requireNoErrors(errors: UserError[] | null | undefined) {
  if (errors?.length) {
    throw new Error(formatPayloadErrors(errors))
  }
}

function unwrapSection(payload: WikiSectionPayload, missing: string): WikiSection {
  requireNoErrors(payload.errors)
  if (!payload.section) {
    throw new Error(missing)
  }
  return payload.section
}

function unwrapDocument(payload: WikiDocumentPayload, missing: string): WikiDocument {
  requireNoErrors(payload.errors)
  if (!payload.document) {
    throw new Error(missing)
  }
  return toWikiDocument(payload.document)
}

function unwrapDelete(payload: DeletePayload, missing: string) {
  requireNoErrors(payload.errors)
  if (!payload.success) {
    throw new Error(missing)
  }
}

function normalizeSection(section: WikiSection): WikiSection {
  return {
    ...section,
    parent_id: section.parent_id ?? null,
  }
}

export async function fetchWikiTree(): Promise<WikiTreeResponse> {
  const data = await graphqlRequest<{ wiki_tree: WikiTreeResponse }>(WIKI_TREE_QUERY)
  return {
    sections: (data.wiki_tree.sections ?? []).map(normalizeSection),
    documents: data.wiki_tree.documents ?? [],
  }
}

export async function fetchWikiDocument(id: string): Promise<WikiDocument> {
  const data = await graphqlRequest<{ wiki_document: WikiDocumentWire | null }>(WIKI_DOCUMENT_QUERY, {
    id,
  })
  if (!data.wiki_document) {
    throw new Error(String(t('errors.wikiDocumentNotFound')))
  }
  return toWikiDocument(data.wiki_document)
}

export async function createWikiSection(input: CreateWikiSectionInput): Promise<WikiSection> {
  const data = await graphqlRequest<{ create_wiki_section: WikiSectionPayload }>(
    CREATE_WIKI_SECTION_MUTATION,
    {
      input: {
        title: input.title,
        parent_id: input.parent_id ?? null,
      },
    },
  )
  return unwrapSection(data.create_wiki_section, String(t('errors.wikiSectionNotCreated')))
}

export async function updateWikiSection(input: UpdateWikiSectionInput): Promise<WikiSection> {
  const data = await graphqlRequest<{ update_wiki_section: WikiSectionPayload }>(
    UPDATE_WIKI_SECTION_MUTATION,
    { input },
  )
  return unwrapSection(data.update_wiki_section, String(t('errors.wikiSectionNotUpdated')))
}

export async function deleteWikiSection(id: string): Promise<void> {
  const data = await graphqlRequest<{ delete_wiki_section: DeletePayload }>(
    DELETE_WIKI_SECTION_MUTATION,
    { id },
  )
  unwrapDelete(data.delete_wiki_section, String(t('errors.wikiSectionNotDeleted')))
}

export async function createWikiDocument(input: CreateWikiDocumentInput): Promise<WikiDocument> {
  const data = await graphqlRequest<{ create_wiki_document: WikiDocumentPayload }>(
    CREATE_WIKI_DOCUMENT_MUTATION,
    {
      input: {
        section_id: input.section_id,
        title: input.title,
        content: serializeWikiDocumentContent(input.content ?? EMPTY_WIKI_DOC),
      },
    },
  )
  return unwrapDocument(data.create_wiki_document, String(t('errors.wikiDocumentNotCreated')))
}

export async function updateWikiDocument(input: UpdateWikiDocumentInput): Promise<WikiDocument> {
  const data = await graphqlRequest<{ update_wiki_document: WikiDocumentPayload }>(
    UPDATE_WIKI_DOCUMENT_MUTATION,
    {
      input: {
        id: input.id,
        title: input.title,
        content:
          input.content === undefined ? undefined : serializeWikiDocumentContent(input.content),
      },
    },
  )
  return unwrapDocument(data.update_wiki_document, String(t('errors.wikiDocumentNotSaved')))
}

export async function deleteWikiDocument(id: string): Promise<void> {
  const data = await graphqlRequest<{ delete_wiki_document: DeletePayload }>(
    DELETE_WIKI_DOCUMENT_MUTATION,
    { id },
  )
  unwrapDelete(data.delete_wiki_document, String(t('errors.wikiDocumentNotDeleted')))
}
