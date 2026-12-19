import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const STORAGE_KEY = 'devband.clientId'

describe('getClientId', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.resetModules()
  })

  afterEach(() => {
    localStorage.clear()
    vi.resetModules()
  })

  it('persists a new id in localStorage', async () => {
    const { getClientId } = await import('./clientId')
    const first = getClientId()
    expect(first).toBeTruthy()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(first)
  })

  it('reuses stored id on subsequent calls', async () => {
    localStorage.setItem(STORAGE_KEY, 'stable-test-id')
    const { getClientId } = await import('./clientId')
    expect(getClientId()).toBe('stable-test-id')
    expect(getClientId()).toBe('stable-test-id')
  })

  it('returns in-memory id when localStorage is unavailable', async () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    const { getClientId } = await import('./clientId')
    const a = getClientId()
    const b = getClientId()
    expect(a).toBeTruthy()
    expect(b).toBe(a)

    getItem.mockRestore()
    setItem.mockRestore()
  })
})