import { nextTick } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NConfigProvider, NMessageProvider } from 'naive-ui'
import { i18n } from '../../i18n'
import en from '../../i18n/locales/en'
import type { WikiDocument } from '../../types/wiki'
import { WIKI_EDITOR_TOOLBAR_HOST_ID } from '../../types/wiki'
import WikiEditor from './WikiEditor.vue'

const documentFixture: WikiDocument = {
  id: 'doc-1',
  section_id: 'sec-1',
  title: 'Code',
  updated_at: '2026-12-21T00:00:00Z',
  created_at: '2026-12-21T00:00:00Z',
  content: {
    type: 'doc',
    content: [
      {
        type: 'codeBlock',
        content: [{ type: 'text', text: 'echo hello' }],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'run ' },
          { type: 'text', text: 'npm test', marks: [{ type: 'code' }] },
        ],
      },
    ],
  },
}

function mountEditor() {
  const host = document.createElement('div')
  host.id = WIKI_EDITOR_TOOLBAR_HOST_ID
  document.body.append(host)

  return mount(
    {
      components: { WikiEditor, NConfigProvider, NMessageProvider },
      setup() {
        return { documentFixture }
      },
      template: `
        <n-config-provider>
          <n-message-provider>
            <WikiEditor :document="documentFixture" />
          </n-message-provider>
        </n-config-provider>
      `,
    },
    {
      attachTo: document.body,
      global: { plugins: [i18n] },
    },
  )
}

describe('WikiEditor code copy', () => {
  const writeText = vi.fn().mockResolvedValue(undefined)

  beforeEach(() => {
    writeText.mockClear()
    i18n.global.locale.value = 'en'
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
      platform: 'Linux',
      userAgent: 'vitest',
    })
  })

  afterEach(() => {
    document.body.replaceChildren()
    vi.unstubAllGlobals()
  })

  it('copies a code block on click and shows a copied toast', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    await nextTick()

    const pre = document.querySelector('.wiki-editor__prose pre')
    expect(pre?.textContent).toContain('echo hello')
    pre?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    expect(writeText).toHaveBeenCalledWith('echo hello')
    expect(document.body.textContent).toContain(en.wiki.copiedToClipboard)
    wrapper.unmount()
  })

  it('copies inline code without surrounding paragraph text', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    await nextTick()

    const inline = document.querySelector('.wiki-editor__prose p code')
    expect(inline?.textContent).toBe('npm test')
    inline?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    expect(writeText).toHaveBeenCalledWith('npm test')
    expect(writeText).not.toHaveBeenCalledWith(expect.stringContaining('run '))
    wrapper.unmount()
  })

  it('does not copy while the document is being edited', async () => {
    const host = document.createElement('div')
    host.id = WIKI_EDITOR_TOOLBAR_HOST_ID
    document.body.append(host)

    const wrapper = mount(
      {
        components: { WikiEditor, NConfigProvider, NMessageProvider },
        setup() {
          return { documentFixture }
        },
        template: `
          <n-config-provider>
            <n-message-provider>
              <WikiEditor :document="documentFixture" :editable="true" />
            </n-message-provider>
          </n-config-provider>
        `,
      },
      {
        attachTo: document.body,
        global: { plugins: [i18n] },
      },
    )
    await flushPromises()
    await nextTick()

    document.querySelector('.wiki-editor__prose pre')?.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    )
    await flushPromises()

    expect(writeText).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
