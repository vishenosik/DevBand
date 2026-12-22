import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMe } from '../api/me'
import {
  PERMISSION_ALL,
  PERMISSION_BRANDING_SETTINGS,
  PERMISSION_DUTY_EDIT,
  PERMISSION_DUTY_VIEW,
  PERMISSION_SERVICES_VIEW,
  usePermissions,
} from './usePermissions'

vi.mock('../api/me', () => ({
  fetchMe: vi.fn(),
}))

vi.mock('../auth', () => ({
  onAccessTokenRefresh: vi.fn(() => () => {}),
}))

async function withPermissions(run: (state: ReturnType<typeof usePermissions>) => Promise<void>) {
  const wrapper = mount(
    defineComponent({
      setup() {
        return usePermissions()
      },
      template: '<div />',
    }),
  )
  const state = wrapper.vm as unknown as ReturnType<typeof usePermissions> & {
    canViewServices: boolean
    canEditWiki: boolean
    canViewDuty: boolean
    canEditDuty: boolean
    permissions: string[]
    error: string | null
    loaded: boolean
  }
  await run(state)
  wrapper.unmount()
}

describe('usePermissions', () => {
  beforeEach(() => {
    vi.mocked(fetchMe).mockReset()
  })

  it('grants every permission when "all" is present', async () => {
    vi.mocked(fetchMe).mockResolvedValue({
      subject: 'user-1',
      roles: ['admin'],
      permissions: [PERMISSION_ALL],
    })
    await withPermissions(async (state) => {
      await state.refresh()
      expect(state.canViewServices).toBe(true)
      expect(state.canEditWiki).toBe(true)
      expect(state.canViewDuty).toBe(true)
      expect(state.canEditDuty).toBe(true)
      expect(state.has(PERMISSION_SERVICES_VIEW)).toBe(true)
      expect(state.has(PERMISSION_BRANDING_SETTINGS)).toBe(true)
    })
  })

  it('respects individual permission grants', async () => {
    vi.mocked(fetchMe).mockResolvedValue({
      subject: 'user-2',
      roles: ['viewer'],
      permissions: [PERMISSION_SERVICES_VIEW],
    })
    await withPermissions(async (state) => {
      await state.refresh()
      expect(state.canViewServices).toBe(true)
      expect(state.canEditWiki).toBe(false)
      expect(state.has(PERMISSION_BRANDING_SETTINGS)).toBe(false)
      expect(state.canViewDuty).toBe(false)
      expect(state.canEditDuty).toBe(false)
    })
  })

  it('grants duty view without duty edit', async () => {
    vi.mocked(fetchMe).mockResolvedValue({
      subject: 'user-3',
      roles: ['duty.viewer'],
      permissions: [PERMISSION_DUTY_VIEW],
    })
    await withPermissions(async (state) => {
      await state.refresh()
      expect(state.canViewDuty).toBe(true)
      expect(state.canEditDuty).toBe(false)
      expect(state.canViewServices).toBe(false)
      expect(state.has(PERMISSION_DUTY_EDIT)).toBe(false)
    })
  })

  it('clears state and sets error on fetch failure', async () => {
    vi.mocked(fetchMe).mockRejectedValue(new Error('network down'))
    await withPermissions(async (state) => {
      await state.refresh()
      expect(state.permissions).toEqual([])
      expect(state.error).toBe('network down')
      expect(state.loaded).toBe(true)
    })
  })
})