export const MEDIA_MAX_BYTES = 8 * 1024 * 1024

export type MediaKind = 'images' | 'files'

export type MediaUpload = {
  kind: MediaKind
  key: string
  url: string
  filename: string
  content_type: string
  size: number
}
