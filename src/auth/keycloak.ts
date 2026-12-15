import Keycloak from 'keycloak-js'
import { fetchKeycloakConfig } from '@/api/auth'

let url = ''
let realm = 'devband'
let clientId = 'devband'

let keycloak: Keycloak | null = null
let initPromise: Promise<void> | null = null

type TokenRefreshListener = () => void
const tokenRefreshListeners = new Set<TokenRefreshListener>()

export function onAccessTokenRefresh(listener: TokenRefreshListener): () => void {
  tokenRefreshListeners.add(listener)
  return () => {
    tokenRefreshListeners.delete(listener)
  }
}

function notifyAccessTokenRefreshed() {
  for (const listener of tokenRefreshListeners) listener()
}

/** When KEYCLOAK_URL on the gateway is empty, the SPA skips login. */
export function isAuthEnabled(): boolean {
  return url.length > 0
}

export function isAuthenticated(): boolean {
  return keycloak?.authenticated === true
}

export function needsLogin(): boolean {
  return isAuthEnabled() && !isAuthenticated()
}

export async function initAuth(): Promise<void> {
  if (!initPromise) {
    initPromise = startAuth()
  }
  await initPromise
}

async function startAuth(): Promise<void> {
  const cfg = await fetchKeycloakConfig()
  url = cfg.url
  realm = cfg.realm
  clientId = cfg.clientId
  if (!isAuthEnabled()) return

  keycloak = new Keycloak({ url, realm, clientId })
  keycloak.onAuthRefreshSuccess = () => {
    notifyAccessTokenRefreshed()
  }
  try {
    await keycloak.init({
      onLoad: 'check-sso',
      pkceMethod: 'S256',
      checkLoginIframe: false,
      silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
      silentCheckSsoFallback: false,
    })
  } catch (err) {
    console.error('Keycloak check-sso failed', err)
  }
}

export function getSubject(): string | undefined {
  return keycloak?.subject ?? undefined
}

export async function getAccessToken(): Promise<string | undefined> {
  if (!keycloak?.authenticated) return undefined
  try {
    await keycloak.updateToken(30)
  } catch {
    await keycloak.login()
    return undefined
  }
  return keycloak.token
}

export function login(redirectUri = window.location.href): void {
  void keycloak?.login({ redirectUri })
}

export function logout(): void {
  void keycloak?.logout({ redirectUri: window.location.origin })
}
