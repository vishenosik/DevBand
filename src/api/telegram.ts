import { apiHeaders } from './http'

export const TEMPLATE_PURPOSE = 'status_changed'
export const DUTY_TEMPLATE_PURPOSE = 'duty_reminder'

export type TelegramBot = {
  configured: boolean
  bot_username?: string
  bot_id?: number
}

export type TelegramChat = {
  id: string
  chat_id: number
  title?: string
  chat_type?: string
  username?: string
  enabled: boolean
  created_at: string
  updated_at: string
}

export type TelegramTemplate = {
  id: string
  purpose: string
  name: string
  body: string
  enabled: boolean
  created_at: string
  updated_at: string
}

async function readError(res: Response): Promise<string> {
  const data = (await res.json().catch(() => null)) as { details?: string; message?: string } | null
  return data?.details || data?.message || `HTTP ${res.status}`
}

async function fetchJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: await apiHeaders({
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    }),
  })
  if (!res.ok) {
    throw new Error(await readError(res))
  }
  if (res.status === 204) {
    return undefined as T
  }
  return (await res.json()) as T
}

export async function fetchTelegramBot(): Promise<TelegramBot> {
  return fetchJSON<TelegramBot>('/api/telegram/bot')
}

export async function validateTelegramBot(): Promise<TelegramBot> {
  return fetchJSON<TelegramBot>('/api/telegram/bot/validate', { method: 'POST' })
}

export async function fetchTelegramChats(): Promise<TelegramChat[]> {
  return fetchJSON<TelegramChat[]>('/api/telegram/chats')
}

export async function setTelegramChatEnabled(id: string, enabled: boolean): Promise<TelegramChat> {
  return fetchJSON<TelegramChat>(`/api/telegram/chats/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled }),
  })
}

export async function deleteTelegramChat(id: string): Promise<void> {
  await fetchJSON<void>(`/api/telegram/chats/${id}`, { method: 'DELETE' })
}

export async function fetchTelegramTemplate(
  purpose = TEMPLATE_PURPOSE,
): Promise<TelegramTemplate | null> {
  const res = await fetch(`/api/telegram/templates/${purpose}`, {
    headers: await apiHeaders(),
  })
  if (res.status === 404) return null
  if (!res.ok) {
    throw new Error(await readError(res))
  }
  return (await res.json()) as TelegramTemplate
}

export async function upsertTelegramTemplate(input: {
  name?: string
  body: string
  enabled: boolean
  purpose?: string
}): Promise<TelegramTemplate> {
  const purpose = input.purpose ?? TEMPLATE_PURPOSE
  return fetchJSON<TelegramTemplate>(`/api/telegram/templates/${purpose}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: input.name ?? purpose,
      body: input.body,
      enabled: input.enabled,
    }),
  })
}

export async function previewTelegramTemplate(
  body: string,
  purpose = TEMPLATE_PURPOSE,
): Promise<string> {
  const data = await fetchJSON<{ text: string }>(`/api/telegram/templates/${purpose}/preview`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  })
  return data.text
}
