import { afterEach, describe, expect, it, vi } from 'vitest'
import { AUTH_PROVIDER_KEYCLOAK } from '@/auth/types'
import { t } from '@/i18n'
import { fetchAuthConfig } from './auth'

describe('fetchAuthConfig', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('maps public gateway settings', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          provider: 'keycloak',
          url: ' http://localhost:8155/ ',
          realm: 'devband',
          client_id: 'devband',
        }),
      })),
    )

    await expect(fetchAuthConfig()).resolves.toEqual({
      provider: AUTH_PROVIDER_KEYCLOAK,
      url: 'http://localhost:8155',
      realm: 'devband',
      clientId: 'devband',
    })
  })

  it('treats an empty provider as login off', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ provider: '' }),
      })),
    )

    await expect(fetchAuthConfig()).resolves.toEqual({
      provider: '',
      url: '',
      realm: 'devband',
      clientId: 'devband',
    })
  })

  it('throws when the gateway is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        json: async () => ({}),
      })),
    )

    await expect(fetchAuthConfig()).rejects.toThrow(String(t('errors.authConfig')))
  })
})
