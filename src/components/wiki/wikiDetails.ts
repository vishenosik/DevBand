import { Details, DetailsContent, DetailsSummary } from '@tiptap/extension-details'
import { t } from '../../i18n'
import type {
  JSONContent,
  MarkdownLexerConfiguration,
  MarkdownParseHelpers,
  MarkdownRendererHelpers,
  MarkdownToken,
  MarkdownTokenizer,
} from '@tiptap/core'

const SPOILER_OPEN = /^:::spoiler(?:[ \t]+([^\n]+))?[ \t]*\n/
const DETAILS_OPEN = /^:::details(?:\s+\{([^}]*)\})?\s*\n/

export function ensureDetailsContentWrapper(element: HTMLElement): void {
  if (element.querySelector(':scope > [data-type="detailsContent"]')) return

  const wrap = element.ownerDocument.createElement('div')
  wrap.setAttribute('data-type', 'detailsContent')

  const move: ChildNode[] = []
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeName === 'SUMMARY') continue
    move.push(child)
  }
  for (const child of move) wrap.appendChild(child)
  if (!wrap.childNodes.length) {
    wrap.appendChild(element.ownerDocument.createElement('p'))
  }
  element.appendChild(wrap)
}

function tokenizeWikiFence(
  src: string,
  openingMatch: RegExpMatchArray,
  lexer: MarkdownLexerConfiguration,
  extra: Record<string, unknown>,
): MarkdownToken | undefined {
  const openingTag = openingMatch[0]
  let level = 1
  const position = openingTag.length
  const remaining = src.slice(position)
  const blockPattern = /^:::([\w-]*)(\s.*)?/gm

  for (;;) {
    const match = blockPattern.exec(remaining)
    if (match === null) break
    const blockType = match[1]
    if (match[2]?.endsWith(':::')) continue
    if (blockType) {
      level += 1
      continue
    }
    level -= 1
    if (level !== 0) continue

    const rawContent = remaining.slice(0, match.index)
    const matchedContent = rawContent.trim()
    const fullMatch = src.slice(0, position + match.index + match[0].length)
    const contentTokens = matchedContent ? lexer.blockTokens(rawContent) : []

    return {
      type: 'details',
      raw: fullMatch,
      content: matchedContent,
      tokens: contentTokens,
      ...extra,
    }
  }
}

const spoilerTokenizer: MarkdownTokenizer = {
  name: 'details',
  level: 'block',
  start(src) {
    const match = src.match(/^:::(?:spoiler|details)\b/m)
    return match?.index ?? -1
  },
  tokenize(src, _tokens, lexer) {
    const spoilerMatch = src.match(SPOILER_OPEN)
    if (spoilerMatch) {
      return tokenizeWikiFence(src, spoilerMatch, lexer, {
        spoiler: true,
        title: spoilerMatch[1]?.trim() ?? '',
      })
    }
    const detailsMatch = src.match(DETAILS_OPEN)
    if (detailsMatch) {
      return tokenizeWikiFence(src, detailsMatch, lexer, { spoiler: false })
    }
  },
}

function renderDetailsMarkdown(node: JSONContent, helpers: MarkdownRendererHelpers): string {
  const children = Array.isArray(node.content) ? node.content : []
  const summary = children.find((child) => child.type === 'detailsSummary')
  const body = children.find((child) => child.type === 'detailsContent')
  const summaryMd = summary?.content ? helpers.renderChildren(summary.content, '') : ''
  const bodyMd = body?.content ? helpers.renderChildren(body.content, '\n\n') : ''
  return `<details>\n<summary>${summaryMd}</summary>\n\n${bodyMd}\n</details>`
}

function parseDetailsMarkdown(token: MarkdownToken, helpers: MarkdownParseHelpers): JSONContent {
  if (token.spoiler) {
    const title = typeof token.title === 'string' ? token.title : ''
    return helpers.createNode('details', { open: false }, [
      helpers.createNode(
        'detailsSummary',
        {},
        title ? [helpers.createTextNode(title)] : [],
      ),
      helpers.createNode('detailsContent', {}, helpers.parseChildren(token.tokens || [])),
    ])
  }

  return helpers.createNode(
    'details',
    token.attributes && typeof token.attributes === 'object' ? token.attributes : {},
    helpers.parseChildren(token.tokens || []),
  )
}

export const WikiDetails = Details.extend({
  addOptions() {
    return {
      ...this.parent?.(),
      persist: true,
      openClassName: 'is-open',
      HTMLAttributes: {
        'data-type': 'details',
      },
      renderToggleButton: ({ element, isOpen }) => {
        element.setAttribute(
          'aria-label',
          isOpen ? t('wiki.collapseSpoiler') : t('wiki.expandSpoiler'),
        )
      },
    }
  },
  parseHTML() {
    return [
      {
        tag: 'details',
        getAttrs: (element) => {
          if (!(element instanceof HTMLElement)) return false
          ensureDetailsContentWrapper(element)
          return { open: element.hasAttribute('open') }
        },
      },
    ]
  },
  markdownTokenizer: spoilerTokenizer,
  parseMarkdown: parseDetailsMarkdown,
  renderMarkdown: renderDetailsMarkdown,
})

export const WikiDetailsSummary = DetailsSummary.extend({
  parseHTML() {
    return [{ tag: 'summary' }]
  },
})

export const WikiDetailsContent = DetailsContent.extend({
  parseHTML() {
    return [{ tag: 'div[data-type="detailsContent"]' }]
  },
})
