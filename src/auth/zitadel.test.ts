import { describe, expect, it, vi } from 'vitest'
import { ZitadelAuthProvider } from './zitadel'

const userLoadedHandlers: Array<(user: { expired: boolean; profile: { sub: string } }) => void> =
  []

let lastScope = ''

vi.mock('oidc-client-ts', () => {
  class UserManager {
    constructor(settings: { scope: string }) {
      lastScope = settings.scope
    }
    events = {
      addUserLoaded: (handler: (user: { expired: boolean; profile: { sub: string } }) => void) => {
        userLoadedHandlers.push(handler)
      },
      addSilentRenewError: vi.fn(),
    }
    getUser = vi.fn(async () => ({ expired: false, profile: { sub: 'zit-1' }, access_token: 'tok' }))
    signinRedirect = vi.fn()
    signoutRedirect = vi.fn()
    signinSilent = vi.fn(async () => ({
      expired: false,
      profile: { sub: 'zit-1' },
      access_token: 'tok',
    }))
    signinRedirectCallback = vi.fn()
  }
  return { UserManager, WebStorageStateStore: class {} }
})

describe('ZitadelAuthProvider', () => {
  it('is disabled without url', () => {
    const provider = new ZitadelAuthProvider({
      provider: 'zitadel',
      url: '',
      realm: '',
      clientId: 'spa',
    })
    expect(provider.isEnabled()).toBe(false)
  })

  it('loads user on init', async () => {
    userLoadedHandlers.length = 0
    const provider = new ZitadelAuthProvider({
      provider: 'zitadel',
      url: 'https://zitadel.example',
      realm: 'org-1',
      clientId: 'spa',
    })
    await provider.init()
    expect(provider.isAuthenticated()).toBe(true)
    expect(provider.getSubject()).toBe('zit-1')
    await expect(provider.getAccessToken()).resolves.toBe('tok')
  })

  it('requests project role scopes', async () => {
    const provider = new ZitadelAuthProvider({
      provider: 'zitadel',
      url: 'https://zitadel.example',
      realm: 'org-1',
      clientId: 'spa',
    })
    await provider.init()
    expect(lastScope).toContain('urn:zitadel:iam:org:projects:roles')
    expect(lastScope).toContain('urn:zitadel:iam:org:project:role:admin')
    expect(lastScope).toContain('urn:zitadel:iam:org:project:role:services.viewer')
    expect(lastScope).toContain('urn:zitadel:iam:org:id:org-1')
  })
})