import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/auth', () => ({
  isAuthEnabled: vi.fn(),
  getAccessToken: vi.fn(),
  getSubject: vi.fn(),
}))

vi.mock('@/lib/clientId', () => ({
  getClientId: vi.fn(() => 'local-client'),
}))

describe('http', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('omits the access token from WebSocket URLs when auth is off', async () => {
    const { isAuthEnabled } = await import('@/auth')
    vi.mocked(isAuthEnabled).mockReturnValue(false)
    const { wsURL } = await import('./http')
    await expect(wsURL('/ws')).resolves.toBe(`ws://${location.host}/ws`)
  })

  it('appends access_token when auth is on', async () => {
    const { isAuthEnabled, getAccessToken } = await import('@/auth')
    vi.mocked(isAuthEnabled).mockReturnValue(true)
    vi.mocked(getAccessToken).mockResolvedValue('token-1')
    const { wsURL } = await import('./http')
    await expect(wsURL('/ws')).resolves.toBe(`ws://${location.host}/ws?access_token=token-1`)
  })
})
