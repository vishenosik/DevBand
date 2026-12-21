import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchBranding } from '../api/branding'
import { DEFAULT_SERVICE_NAME, applyDocumentBranding, useBranding } from './useBranding'

vi.mock('../api/branding', async () => {
  const actual = await vi.importActual<typeof import('../api/branding')>('../api/branding')
  return {
    ...actual,
    fetchBranding: vi.fn(),
    updateBrandingName: vi.fn(),
    uploadBrandingAsset: vi.fn(),
    clearBrandingAsset: vi.fn(),
  }
})

async function withBranding(run: (state: ReturnType<typeof useBranding>) => Promise<void>) {
  const wrapper = mount(
    defineComponent({
      setup() {
        return useBranding()
      },
      template: '<div />',
    }),
  )
  const state = wrapper.vm as unknown as ReturnType<typeof useBranding>
  await run(state)
  wrapper.unmount()
}

describe('useBranding', () => {
  beforeEach(() => {
    vi.mocked(fetchBranding).mockReset()
    document.title = DEFAULT_SERVICE_NAME
  })

  it('applies service name and favicon from the API', async () => {
    vi.mocked(fetchBranding).mockResolvedValue({
      service_name: 'Acme Ops',
      logo_url: '/api/service/branding/logo?v=1',
      favicon_url: '/api/service/branding/favicon?v=1',
      updated_at: '2026-12-21T00:00:00Z',
    })

    await withBranding(async (state) => {
      await state.refresh()
      expect(state.serviceName).toBe('Acme Ops')
      expect(state.logoUrl).toBe('/api/service/branding/logo?v=1')
      expect(document.title).toBe('Acme Ops')
      const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
      expect(icon?.getAttribute('href')).toBe('/api/service/branding/favicon?v=1')
    })
  })

  it('keeps DevBand defaults when fetch fails', async () => {
    vi.mocked(fetchBranding).mockRejectedValue(new Error('offline'))

    await withBranding(async (state) => {
      await state.refresh()
      expect(state.serviceName).toBe(DEFAULT_SERVICE_NAME)
      expect(state.logoUrl).toBeNull()
      expect(state.error).toBe('offline')
      expect(document.title).toBe(DEFAULT_SERVICE_NAME)
    })
  })
})

describe('applyDocumentBranding', () => {
  it('restores the default favicon when none is set', () => {
    applyDocumentBranding('Ops', '/custom.ico')
    applyDocumentBranding('Ops', null)
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    expect(icon?.getAttribute('href')).toBe('/favicon.svg')
    expect(icon?.getAttribute('type')).toBe('image/svg+xml')
  })
})
