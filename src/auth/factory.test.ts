import { describe, expect, it, vi } from 'vitest'
import { DisabledAuthProvider } from './disabled'
import { createAuthProvider } from './factory'
import { KeycloakAuthProvider } from './keycloak'
import { AUTH_PROVIDER_KEYCLOAK, AUTH_PROVIDER_ZITADEL } from './types'

vi.mock('keycloak-js', () => ({
  default: class {
    authenticated = false
    init = vi.fn(async () => true)
  },
}))

describe('createAuthProvider', () => {
  it('returns a disabled session when provider is empty', () => {
    const provider = createAuthProvider({
      provider: '',
      url: 'http://localhost:8155',
      realm: 'devband',
      clientId: 'devband',
    })
    expect(provider).toBeInstanceOf(DisabledAuthProvider)
    expect(provider.isEnabled()).toBe(false)
  })

  it('returns a disabled session when url is empty', () => {
    const provider = createAuthProvider({
      provider: AUTH_PROVIDER_KEYCLOAK,
      url: '',
      realm: 'devband',
      clientId: 'devband',
    })
    expect(provider).toBeInstanceOf(DisabledAuthProvider)
  })

  it('selects Keycloak when AUTH_PROVIDER is keycloak', () => {
    const provider = createAuthProvider({
      provider: AUTH_PROVIDER_KEYCLOAK,
      url: 'http://localhost:8155',
      realm: 'devband',
      clientId: 'devband',
    })
    expect(provider).toBeInstanceOf(KeycloakAuthProvider)
    expect(provider.id).toBe(AUTH_PROVIDER_KEYCLOAK)
    expect(provider.isEnabled()).toBe(true)
  })

  it('rejects zitadel until that adapter exists', () => {
    expect(() =>
      createAuthProvider({
        provider: AUTH_PROVIDER_ZITADEL,
        url: 'http://localhost:8080',
        realm: 'devband',
        clientId: 'devband',
      }),
    ).toThrow(/zitadel/)
  })

  it('rejects unknown providers', () => {
    expect(() =>
      createAuthProvider({
        provider: 'ldap',
        url: 'http://localhost:8080',
        realm: 'devband',
        clientId: 'devband',
      }),
    ).toThrow(/Неизвестный провайдер/)
  })
})
