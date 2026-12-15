const CLIENT_ID_KEY = 'devband.clientId'

let memoryId: string | null = null

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`
}

/** Stable browser id for push and other client-scoped APIs when there is no OIDC session. */
export function getClientId(): string {
  if (memoryId) return memoryId
  try {
    const stored = localStorage.getItem(CLIENT_ID_KEY)
    if (stored) {
      memoryId = stored
      return stored
    }
    const id = generateId()
    localStorage.setItem(CLIENT_ID_KEY, id)
    memoryId = id
    return id
  } catch {
    memoryId = generateId()
    return memoryId
  }
}
