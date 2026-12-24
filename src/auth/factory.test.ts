import { describe, expect, it, vi } from 'vitest'
import { DisabledAuthProvider } from './disabled'
import { createAuthProvider } from './factory'
import { KeycloakAuthProvider } from './keycloak'
import { AUTH_PROVIDER_DISABLED, AUTH_PROVIDER_KEYCLOAK, AUTH_PROVIDER_ZITADEL } from './types'
import { ZitadelAuthProvider } from './zitadel'

vi.mock('keycloak-js', () => ({
  default: class {
    authenticated = false
    init = vi.fn(async () => true)
  },
}))

vi.mock('oidc-client-ts', () => ({
  UserManager: class {
    events = { addUserLoaded: vi.fn(), addSilentRenewError: vi.fn() }
    getUser = vi.fn(async () => null)
    signinRedirect = vi.fn()
    signoutRedirect = vi.fn()
    signinSilent = vi.fn()
    signinRedirectCallback = vi.fn()
  },
  WebStorageStateStore: class {},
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

  it('selects Zitadel when AUTH_PROVIDER is zitadel', () => {
    const provider = createAuthProvider({
      provider: AUTH_PROVIDER_ZITADEL,
      url: 'https://zitadel.example',
      realm: 'org-1',
      clientId: 'spa',
    })
    expect(provider).toBeInstanceOf(ZitadelAuthProvider)
    expect(provider.id).toBe(AUTH_PROVIDER_ZITADEL)
  })

  it('returns disabled when provider is disabled', () => {
    const provider = createAuthProvider({
      provider: AUTH_PROVIDER_DISABLED,
      url: 'https://zitadel.example',
      realm: 'devband',
      clientId: 'devband',
    })
    expect(provider).toBeInstanceOf(DisabledAuthProvider)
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
