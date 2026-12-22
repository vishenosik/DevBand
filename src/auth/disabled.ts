import type { AuthProvider } from './types'

/** No-op session when the gateway has no identity provider configured. */
export class DisabledAuthProvider implements AuthProvider {
  readonly id = '' as const

  async init(): Promise<void> {}

  isEnabled(): boolean {
    return false
  }

  isAuthenticated(): boolean {
    return false
  }

  async getAccessToken(): Promise<string | undefined> {
    return undefined
  }

  getSubject(): string | undefined {
    return undefined
  }

  login(): void {}

  logout(): void {}

  onAccessTokenRefresh(): () => void {
    return () => {}
  }
}
