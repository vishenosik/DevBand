import { apiHeaders } from './http'

export type MeResponse = {
  subject: string
  roles: string[]
  permissions: string[]
}

export async function fetchMe(): Promise<MeResponse> {
  const res = await fetch('/api/me', {
    headers: await apiHeaders(),
  })
  if (!res.ok) {
    throw new Error('Не удалось загрузить профиль доступов')
  }
  const data = (await res.json()) as MeResponse
  return {
    subject: data.subject ?? '',
    roles: data.roles ?? [],
    permissions: data.permissions ?? [],
  }
}
