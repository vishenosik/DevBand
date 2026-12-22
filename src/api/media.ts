import { apiHeaders } from './http'
import { MEDIA_MAX_BYTES, type MediaKind, type MediaUpload } from '../types/media'

export type { MediaKind, MediaUpload }

async function readError(res: Response): Promise<string> {
  const data = (await res.json().catch(() => null)) as { details?: string; message?: string } | null
  return data?.details || data?.message || `HTTP ${res.status}`
}

export async function uploadMedia(file: File, kind: MediaKind): Promise<MediaUpload> {
  if (file.size > MEDIA_MAX_BYTES) {
    throw new Error('Файл больше 8 МБ')
  }
  if (kind === 'images' && !file.type.startsWith('image/')) {
    throw new Error('Можно загрузить только изображение')
  }

  const body = new FormData()
  body.append('file', file, file.name)
  const res = await fetch(`/api/media/${kind}`, {
    method: 'POST',
    headers: await apiHeaders(),
    body,
  })
  if (!res.ok) {
    throw new Error(await readError(res))
  }
  return (await res.json()) as MediaUpload
}

export function uploadImage(file: File): Promise<MediaUpload> {
  return uploadMedia(file, 'images')
}

export function uploadFile(file: File): Promise<MediaUpload> {
  return uploadMedia(file, 'files')
}
