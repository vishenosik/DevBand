import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchBranding } from '../api/branding'
import { DEFAULT_SERVICE_NAME, applyDocumentBranding, useBranding } from './useBranding'
import { useTheme } from './useTheme'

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
    useTheme().setThemeMode('light')
  })

  it('applies service name and uses the logo as favicon', async () => {
    vi.mocked(fetchBranding).mockResolvedValue({
      service_name: 'Acme Ops',
      logo_url: '/api/service/branding/logo?v=1',
      logo_dark_url: null,
      updated_at: '2026-12-21T00:00:00Z',
    })

    await withBranding(async (state) => {
      await state.refresh()
      expect(state.serviceName).toBe('Acme Ops')
      expect(state.logoUrl).toBe('/api/service/branding/logo?v=1')
      expect(state.activeLogoUrl).toBe('/api/service/branding/logo?v=1')
      expect(document.title).toBe('Acme Ops')
      const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
      expect(icon?.getAttribute('href')).toBe('/api/service/branding/logo?v=1')
    })
  })

  it('uses the dark logo in dark theme and falls back to the light logo', async () => {
    useTheme().setThemeMode('dark')
    vi.mocked(fetchBranding).mockResolvedValue({
      service_name: 'Acme Ops',
      logo_url: '/api/service/branding/logo?v=1',
      logo_dark_url: '/api/service/branding/logo-dark?v=2',
      updated_at: '2026-12-21T00:00:00Z',
    })

    await withBranding(async (state) => {
      await state.refresh()
      expect(state.activeLogoUrl).toBe('/api/service/branding/logo-dark?v=2')
      const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
      expect(icon?.getAttribute('href')).toBe('/api/service/branding/logo-dark?v=2')

      useTheme().setThemeMode('light')
      expect(state.activeLogoUrl).toBe('/api/service/branding/logo?v=1')
    })
  })

  it('falls back to the light logo in dark theme when no dark logo is set', async () => {
    useTheme().setThemeMode('dark')
    vi.mocked(fetchBranding).mockResolvedValue({
      service_name: 'Acme Ops',
      logo_url: '/api/service/branding/logo?v=1',
      logo_dark_url: null,
      updated_at: '2026-12-21T00:00:00Z',
    })

    await withBranding(async (state) => {
      await state.refresh()
      expect(state.activeLogoUrl).toBe('/api/service/branding/logo?v=1')
    })
  })

  it('keeps DevBand defaults when fetch fails', async () => {
    vi.mocked(fetchBranding).mockRejectedValue(new Error('offline'))

    await withBranding(async (state) => {
      await state.refresh()
      expect(state.serviceName).toBe(DEFAULT_SERVICE_NAME)
      expect(state.logoUrl).toBeNull()
      expect(state.logoDarkUrl).toBeNull()
      expect(state.error).toBe('offline')
      expect(document.title).toBe(DEFAULT_SERVICE_NAME)
    })
  })
})

describe('applyDocumentBranding', () => {
  it('restores the default favicon when no logo is set', () => {
    applyDocumentBranding('Ops', '/api/service/branding/logo?v=1')
    applyDocumentBranding('Ops', null)
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    expect(icon?.getAttribute('href')).toBe('/favicon.svg')
    expect(icon?.getAttribute('type')).toBe('image/svg+xml')
  })
})
