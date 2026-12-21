import { apiHeaders } from './http'

export const BRANDING_MAX_BYTES = 1 << 20
export const DEFAULT_SERVICE_NAME = 'DevBand'
export const DEFAULT_FAVICON_HREF = '/favicon.svg'

export type BrandingAssetKind = 'logo' | 'logo_dark'

export type Branding = {
  service_name: string
  logo_url: string | null
  logo_dark_url: string | null
  updated_at: string
}

async function readError(res: Response): Promise<string> {
  const data = (await res.json().catch(() => null)) as { details?: string; message?: string } | null
  return data?.details || data?.message || `HTTP ${res.status}`
}

function normalizeBranding(data: Partial<Branding> | null | undefined): Branding {
  return {
    service_name: data?.service_name?.trim() || DEFAULT_SERVICE_NAME,
    logo_url: data?.logo_url ?? null,
    logo_dark_url: data?.logo_dark_url ?? null,
    updated_at: data?.updated_at ?? '',
  }
}

export async function fetchBranding(): Promise<Branding> {
  const res = await fetch('/api/service/branding')
  if (!res.ok) {
    throw new Error(await readError(res))
  }
  return normalizeBranding((await res.json()) as Partial<Branding>)
}

async function fetchBrandingJSON(url: string, init?: RequestInit): Promise<Branding> {
  const headers = await apiHeaders(init?.headers)
  const res = await fetch(url, {
    ...init,
    headers,
  })
  if (!res.ok) {
    throw new Error(await readError(res))
  }
  return normalizeBranding((await res.json()) as Partial<Branding>)
}

export async function updateBrandingName(serviceName: string): Promise<Branding> {
  return fetchBrandingJSON('/api/branding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_name: serviceName }),
  })
}

function assetPath(kind: BrandingAssetKind): string {
  return kind === 'logo_dark' ? '/api/branding/logo-dark' : '/api/branding/logo'
}

export async function uploadBrandingAsset(
  kind: BrandingAssetKind,
  file: File,
): Promise<Branding> {
  if (file.size > BRANDING_MAX_BYTES) {
    throw new Error('Файл больше 1 МБ')
  }
  if (file.type && !file.type.startsWith('image/') && file.type !== 'image/x-icon') {
    throw new Error('Можно загрузить только изображение')
  }

  const body = new FormData()
  body.append('file', file, file.name)
  return fetchBrandingJSON(assetPath(kind), {
    method: 'PUT',
    body,
  })
}

export async function clearBrandingAsset(kind: BrandingAssetKind): Promise<Branding> {
  return fetchBrandingJSON(assetPath(kind), { method: 'DELETE' })
}
